//! Live workflow rooms: presence, cursors and graph patches relayed between
//! everyone who has a workflow open (its owner and their supervisors).
//!
//! State lives in memory in this API process; the production deployment runs
//! a single API instance. Graph patches are relayed as-is (opaque JSON); the
//! clients apply them and persist the workflow through the REST API.

use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
};

use serde::Serialize;
use tokio::sync::broadcast;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Peer {
    pub conn_id: Uuid,
    pub user_id: Uuid,
    pub name: String,
    /// `owner` (the workflow's author), `supervisor` (teacher, admin), or an
    /// invited classmate: `editor` or `viewer` (read-only).
    pub role: &'static str,
    pub color: &'static str,
    /// Invisible supervisors are hidden from the owner and cannot edit.
    pub invisible: bool,
}

#[derive(Debug, Clone)]
pub enum Event {
    /// The peer list changed; each connection renders its own view of it.
    Presence,
    /// A JSON message to relay to everyone but its sender.
    Relay { from: Uuid, payload: Arc<str> },
    /// An invited classmate's access changed (`None`: every invited peer,
    /// e.g. the workflow was deleted): their connections close so they
    /// reload it and reconnect with their current rights, if any.
    Access(Option<Uuid>),
}

struct Room {
    tx: broadcast::Sender<Event>,
    peers: Vec<Peer>,
}

#[derive(Default)]
pub struct LiveHub {
    rooms: Mutex<HashMap<Uuid, Room>>,
}

const COLORS: &[&str] = &[
    "#7C5CFF", "#E5484D", "#12A594", "#F76B15", "#3E63DD", "#D6409F", "#46A758", "#AB4ABA",
];

pub fn color_for(user: Uuid) -> &'static str {
    COLORS[(user.as_u128() % COLORS.len() as u128) as usize]
}

impl LiveHub {
    /// Adds a peer to a workflow room and announces it.
    pub fn join(&self, room: Uuid, peer: Peer) -> broadcast::Receiver<Event> {
        let mut rooms = self.rooms.lock().unwrap();
        let entry = rooms.entry(room).or_insert_with(|| Room {
            tx: broadcast::channel(256).0,
            peers: Vec::new(),
        });
        entry.peers.push(peer);
        let rx = entry.tx.subscribe();
        let _ = entry.tx.send(Event::Presence);
        rx
    }

    pub fn leave(&self, room: Uuid, conn: Uuid) {
        let mut rooms = self.rooms.lock().unwrap();
        if let Some(entry) = rooms.get_mut(&room) {
            entry.peers.retain(|p| p.conn_id != conn);
            if entry.peers.is_empty() {
                rooms.remove(&room);
            } else {
                let _ = entry.tx.send(Event::Presence);
            }
        }
    }

    pub fn set_invisible(&self, room: Uuid, conn: Uuid, invisible: bool) {
        let mut rooms = self.rooms.lock().unwrap();
        if let Some(entry) = rooms.get_mut(&room) {
            if let Some(peer) = entry.peers.iter_mut().find(|p| p.conn_id == conn) {
                peer.invisible = invisible;
            }
            let _ = entry.tx.send(Event::Presence);
        }
    }

    pub fn relay(&self, room: Uuid, from: Uuid, payload: String) {
        let rooms = self.rooms.lock().unwrap();
        if let Some(entry) = rooms.get(&room) {
            let _ = entry.tx.send(Event::Relay {
                from,
                payload: payload.into(),
            });
        }
    }

    /// Closes the live connections of an invited user (or of every invited
    /// user) whose access to the workflow changed.
    pub fn access_changed(&self, room: Uuid, user: Option<Uuid>) {
        let rooms = self.rooms.lock().unwrap();
        if let Some(entry) = rooms.get(&room) {
            let _ = entry.tx.send(Event::Access(user));
        }
    }

    /// Peers as seen by `viewer`: the owner never sees invisible supervisors.
    pub fn peers_for(&self, room: Uuid, viewer: &Peer) -> Vec<Peer> {
        let rooms = self.rooms.lock().unwrap();
        rooms
            .get(&room)
            .map(|entry| {
                entry
                    .peers
                    .iter()
                    .filter(|p| {
                        p.conn_id == viewer.conn_id || viewer.role == "supervisor" || !p.invisible
                    })
                    .cloned()
                    .collect()
            })
            .unwrap_or_default()
    }

    /// Whether `conn` currently is a visible peer of `room`.
    pub fn is_visible(&self, room: Uuid, conn: Uuid) -> bool {
        let rooms = self.rooms.lock().unwrap();
        rooms
            .get(&room)
            .and_then(|entry| entry.peers.iter().find(|p| p.conn_id == conn))
            .is_some_and(|p| !p.invisible)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn peer(role: &'static str, invisible: bool) -> Peer {
        let user = Uuid::new_v4();
        Peer {
            conn_id: Uuid::new_v4(),
            user_id: user,
            name: role.into(),
            role,
            color: color_for(user),
            invisible,
        }
    }

    #[test]
    fn owner_does_not_see_invisible_supervisors() {
        let hub = LiveHub::default();
        let room = Uuid::new_v4();
        let student = peer("owner", false);
        let teacher = peer("supervisor", true);
        let _a = hub.join(room, student.clone());
        let _b = hub.join(room, teacher.clone());

        assert_eq!(hub.peers_for(room, &student).len(), 1);
        assert_eq!(hub.peers_for(room, &teacher).len(), 2);

        hub.set_invisible(room, teacher.conn_id, false);
        assert_eq!(hub.peers_for(room, &student).len(), 2);
        assert!(hub.is_visible(room, teacher.conn_id));

        hub.leave(room, teacher.conn_id);
        hub.leave(room, student.conn_id);
        assert!(hub.rooms.lock().unwrap().is_empty());
    }

    #[test]
    fn presence_and_relays_reach_subscribers() {
        let hub = LiveHub::default();
        let room = Uuid::new_v4();
        let a = peer("owner", false);
        let mut rx = hub.join(room, a.clone());
        assert!(matches!(rx.try_recv(), Ok(Event::Presence)));
        hub.relay(room, a.conn_id, "{}".into());
        assert!(matches!(rx.try_recv(), Ok(Event::Relay { from, .. }) if from == a.conn_id));
    }

    #[test]
    fn access_changes_reach_the_room() {
        let hub = LiveHub::default();
        let room = Uuid::new_v4();
        let guest = peer("viewer", false);
        let mut rx = hub.join(room, guest.clone());
        assert!(matches!(rx.try_recv(), Ok(Event::Presence)));
        hub.access_changed(room, Some(guest.user_id));
        assert!(matches!(rx.try_recv(), Ok(Event::Access(Some(u))) if u == guest.user_id));
        hub.access_changed(room, None);
        assert!(matches!(rx.try_recv(), Ok(Event::Access(None))));
        // No room, nothing to notify.
        hub.access_changed(Uuid::new_v4(), None);
    }
}
