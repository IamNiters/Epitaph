use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use epitaph_api::config::Config;
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;

const ALLOWED_ORIGIN: &str = "https://app.epitaph.test";

fn app() -> Router {
    let config = Config::from_lookup(|name| match name {
        "APP_ENV" => Some("test".into()),
        "CORS_ALLOWED_ORIGINS" => Some(ALLOWED_ORIGIN.into()),
        _ => None,
    })
    .expect("configuration de test valide");
    epitaph_api::app(config)
}

async fn json_body(response: axum::response::Response) -> Value {
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).expect("corps JSON")
}

#[tokio::test]
async fn health_returns_ok_with_version_and_environment() {
    let response = app()
        .oneshot(Request::get("/health").body(Body::empty()).unwrap())
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::OK);
    assert!(response.headers().contains_key("x-request-id"));
    assert_eq!(
        json_body(response).await,
        json!({
            "status": "ok",
            "version": env!("CARGO_PKG_VERSION"),
            "environment": "test",
        })
    );
}

#[tokio::test]
async fn unknown_route_returns_json_404() {
    let response = app()
        .oneshot(Request::get("/nope").body(Body::empty()).unwrap())
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::NOT_FOUND);
    assert_eq!(json_body(response).await["error"]["code"], "not_found");
}

#[tokio::test]
async fn cors_allows_only_configured_origins() {
    let preflight = |origin: &'static str| {
        Request::builder()
            .method(Method::OPTIONS)
            .uri("/health")
            .header(header::ORIGIN, origin)
            .header(header::ACCESS_CONTROL_REQUEST_METHOD, "GET")
            .body(Body::empty())
            .unwrap()
    };

    let allowed = app().oneshot(preflight(ALLOWED_ORIGIN)).await.unwrap();
    assert_eq!(
        allowed.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN],
        ALLOWED_ORIGIN
    );

    let refused = app().oneshot(preflight("https://evil.test")).await.unwrap();
    assert!(
        !refused
            .headers()
            .contains_key(header::ACCESS_CONTROL_ALLOW_ORIGIN)
    );
}
