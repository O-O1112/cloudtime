use base64::{engine::general_purpose::STANDARD, Engine as _};

const MAX_MASCOT_BYTES: usize = 5 * 1024 * 1024; // 5 MB

pub fn validate_and_encode_mascot_image(bytes: &[u8]) -> Result<String, String> {
    if bytes.is_empty() || bytes.len() > MAX_MASCOT_BYTES {
        return Err("圖片大小需介於 1 byte 至 5 MB 之間".to_string());
    }

    let mime = detect_safe_image_mime(bytes)
        .ok_or_else(|| "僅允許 PNG、JPEG、WebP 或 GIF 圖片格式（禁止 SVG）".to_string())?;

    let b64 = STANDARD.encode(bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}

pub fn detect_safe_image_mime(bytes: &[u8]) -> Option<&'static str> {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if bytes.len() >= 8 && bytes[..8] == [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] {
        return Some("image/png");
    }
    // JPEG: FF D8 FF
    if bytes.len() >= 3 && bytes[..3] == [0xFF, 0xD8, 0xFF] {
        return Some("image/jpeg");
    }
    // GIF: GIF87a or GIF89a
    if bytes.len() >= 6 && (&bytes[..6] == b"GIF87a" || &bytes[..6] == b"GIF89a") {
        return Some("image/gif");
    }
    // WebP: RIFF....WEBP
    if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some("image/webp");
    }
    None
}

pub fn decode_png_base64(input: &str) -> Result<Vec<u8>, String> {
    let raw = input
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(input);
    let bytes = STANDARD
        .decode(raw.trim())
        .map_err(|_| "PNG Base64 格式不合法".to_string())?;
    if detect_safe_image_mime(&bytes) != Some("image/png") {
        return Err("僅接受合法 PNG 檔案內容".to_string());
    }
    if bytes.len() > 12 * 1024 * 1024 {
        return Err("匯出圖片過大".to_string());
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rejects_svg_and_oversized_images() {
        let svg = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>";
        assert!(validate_and_encode_mascot_image(svg).is_err());

        let fake_big = vec![0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        let mut oversized = fake_big.clone();
        oversized.resize(MAX_MASCOT_BYTES + 1, 0);
        assert!(validate_and_encode_mascot_image(&oversized).is_err());

        let encoded = validate_and_encode_mascot_image(&fake_big).unwrap();
        assert!(encoded.starts_with("data:image/png;base64,"));
    }
}
