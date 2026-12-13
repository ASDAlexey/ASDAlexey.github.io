use std::time::Duration;

use anyhow::{Context, Result, ensure};
use reqwest::{Client, Response, StatusCode, header, redirect, retry};

const ENDPOINT: &str = "https://github.com/users/ASDAlexey/contributions";
const TIMEOUT: Duration = Duration::from_secs(15);
const MAX_BODY_BYTES: usize = 1024 * 1024;

pub(super) async fn html() -> Result<String> {
    let client = Client::builder()
        .https_only(true)
        .no_proxy()
        .redirect(redirect::Policy::none())
        .retry(retry::never())
        .timeout(TIMEOUT)
        .build()
        .context("could not configure HTTPS client")?;
    let response = client
        .get(ENDPOINT)
        .header(header::ACCEPT, "text/html")
        .header(header::ACCEPT_LANGUAGE, "en")
        .send()
        .await
        .map_err(|_| anyhow::anyhow!("GitHub request failed"))?;
    read_html(response).await
}

async fn read_html(mut response: Response) -> Result<String> {
    ensure!(
        response.status() == StatusCode::OK,
        "GitHub did not return HTTP 200"
    );
    let content_type = response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(';').next());
    ensure!(
        content_type.is_some_and(|value| value.trim().eq_ignore_ascii_case("text/html")),
        "GitHub did not return HTML"
    );
    ensure!(
        response
            .content_length()
            .is_none_or(|length| length <= MAX_BODY_BYTES as u64),
        "GitHub response exceeded size limit"
    );

    let mut body = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| anyhow::anyhow!("could not read GitHub response"))?
    {
        ensure!(
            chunk.len() <= MAX_BODY_BYTES - body.len(),
            "GitHub response exceeded size limit"
        );
        body.extend_from_slice(&chunk);
    }
    String::from_utf8(body).map_err(|_| anyhow::anyhow!("GitHub response was not UTF-8"))
}

#[cfg(test)]
mod tests {
    use std::io;

    use futures_util::stream;
    use reqwest::Body;

    use super::*;

    fn read(response: http::Response<impl Into<Body>>) -> Result<String> {
        tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap()
            .block_on(read_html(response.into()))
    }

    #[test]
    fn requires_html_success_and_utf8() {
        for (status, content_type, body, reason) in [
            (302, "text/html", b"redirect".as_slice(), "HTTP 200"),
            (200, "text/plain", b"not HTML".as_slice(), "return HTML"),
            (200, "text/html", b"\xff".as_slice(), "not UTF-8"),
        ] {
            let response = http::Response::builder()
                .status(status)
                .header(header::CONTENT_TYPE, content_type)
                .body(body)
                .unwrap();
            assert!(read(response).unwrap_err().to_string().contains(reason));
        }

        let response = http::Response::builder()
            .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
            .body("<table></table>")
            .unwrap();
        assert_eq!(read(response).unwrap(), "<table></table>");
    }

    #[test]
    fn caps_both_known_length_and_chunked_responses() {
        let chunked = Body::wrap_stream(stream::iter([
            Ok::<_, io::Error>(vec![b'a'; MAX_BODY_BYTES]),
            Ok(vec![b'b']),
        ]));
        for body in [Body::from(vec![b'a'; MAX_BODY_BYTES + 1]), chunked] {
            let response = http::Response::builder()
                .header(header::CONTENT_TYPE, "text/html")
                .body(body)
                .unwrap();
            assert_eq!(
                read(response).unwrap_err().to_string(),
                "GitHub response exceeded size limit"
            );
        }
    }

    #[test]
    fn does_not_disclose_stream_errors() {
        let body = Body::wrap_stream(stream::iter([Err::<Vec<u8>, _>(io::Error::other(
            "raw stream error",
        ))]));
        let response = http::Response::builder()
            .header(header::CONTENT_TYPE, "text/html")
            .body(body)
            .unwrap();
        assert_eq!(
            format!("{:#}", read(response).unwrap_err()),
            "could not read GitHub response"
        );
    }
}
