import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AdminMediaPanel } from './AdminMediaPanel'

export function AdminPage() {
  const { user, loading } = useAuth()
  const isAdmin = user?.role === 'admin'

  return (
    <div className="epitaph-app">
      <main>
        <div className="intro">
          <div><h1>Administration</h1></div>
          <Link className="back-link" to="/espace">Retour à mon espace</Link>
        </div>
        {loading ? (
          <p role="status">Vérification de la session…</p>
        ) : !isAdmin ? (
          <section className="studio-panel">
            <h2>Accès réservé aux administrateurs</h2>
            {!user && <p><Link className="back-link" to="/">Se connecter depuis l’accueil</Link></p>}
          </section>
        ) : (
          <>
          <div className="studio-columns">
            <section className="studio-panel">
              <h2>Compte administrateur</h2>
              <p>{user.displayName}</p>
              <p>{user.email}</p>
              <Link className="back-link" to="/design-system">Ouvrir le système de design</Link>
            </section>
            <section className="studio-panel">
              <h2>Abonnements</h2>
              <p>La gestion des offres et de la facturation sera disponible après le raccordement au prestataire de paiement.</p>
            </section>
          </div>
          <AdminMediaPanel />
          </>
        )}
      </main>
    </div>
  )
}
