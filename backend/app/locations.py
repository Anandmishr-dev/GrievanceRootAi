import hashlib
from typing import Dict, Tuple

BHOPAL_LOCALITIES: Dict[str, dict] = {
    "Kolar Road": {
        "zone": "Zone 18 — Kolar",
        "lat": 23.1731,
        "lng": 77.4192,
        "hi": "कोलार रोड",
        "aliases": ["kolar", "kolar road", "कोलार", "कोलार रोड", "sarvadharam", "bairagarh chichli"],
    },
    "MP Nagar": {
        "zone": "Zone 10 — MP Nagar",
        "lat": 23.2332,
        "lng": 77.4343,
        "hi": "एमपी नगर",
        "aliases": ["mp nagar", "m.p. nagar", "maharana pratap nagar", "एमपी नगर", "zone 1", "zone 2"],
    },
    "Arera Colony": {
        "zone": "Zone 11 — Arera Colony",
        "lat": 23.2145,
        "lng": 77.4326,
        "hi": "अरेरा कॉलोनी",
        "aliases": ["arera", "arera colony", "अरेरा", "अरेरा कॉलोनी", "e-4", "e-5", "10 no"],
    },
    "Old Bhopal (Chowk Bazaar)": {
        "zone": "Zone 03 — Old City",
        "lat": 23.2608,
        "lng": 77.4026,
        "hi": "पुराना भोपाल (चौक बाज़ार)",
        "aliases": ["old bhopal", "chowk", "chowk bazaar", "peer gate", "पुराना भोपाल", "चौक बाजार", "चौक बाज़ार"],
    },
    "Jahangirabad": {
        "zone": "Zone 07 — Jahangirabad",
        "lat": 23.2496,
        "lng": 77.4184,
        "hi": "जहांगीराबाद",
        "aliases": ["jahangirabad", "जहांगीराबाद", "barkhedi", "बरखेड़ी"],
    },
    "Shahpura": {
        "zone": "Zone 12 — Shahpura",
        "lat": 23.1977,
        "lng": 77.4272,
        "hi": "शाहपुरा",
        "aliases": ["shahpura", "शाहपुरा", "trilanga", "त्रिलंगा"],
    },
    "Habibganj (Rani Kamalapati)": {
        "zone": "Zone 10 — Habibganj",
        "lat": 23.2229,
        "lng": 77.4384,
        "hi": "हबीबगंज (रानी कमलापति)",
        "aliases": ["habibganj", "rani kamalapati", "हबीबगंज", "रानी कमलापति", "habibganj underpass"],
    },
    "TT Nagar": {
        "zone": "Zone 05 — TT Nagar",
        "lat": 23.2371,
        "lng": 77.3995,
        "hi": "टीटी नगर",
        "aliases": ["tt nagar", "t.t. nagar", "new market", "टीटी नगर", "न्यू मार्केट"],
    },
    "Bairagarh (Sant Hirdaram Nagar)": {
        "zone": "Zone 01 — Bairagarh",
        "lat": 23.2725,
        "lng": 77.3389,
        "hi": "बैरागढ़ (संत हिरदाराम नगर)",
        "aliases": ["bairagarh", "sant hirdaram nagar", "बैरागढ़", "संत हिरदाराम नगर"],
    },
    "Ayodhya Nagar": {
        "zone": "Zone 16 — Ayodhya Nagar",
        "lat": 23.2772,
        "lng": 77.4765,
        "hi": "अयोध्या नगर",
        "aliases": ["ayodhya nagar", "ayodhya bypass", "अयोध्या नगर", "अयोध्या बायपास"],
    },
    "Govindpura": {
        "zone": "Zone 14 — Govindpura",
        "lat": 23.2512,
        "lng": 77.4561,
        "hi": "गोविंदपुरा",
        "aliases": ["govindpura", "bhel", "गोविंदपुरा", "भेल"],
    },
    "Saket Nagar": {
        "zone": "Zone 13 — Saket Nagar",
        "lat": 23.2102,
        "lng": 77.4556,
        "hi": "साकेत नगर",
        "aliases": ["saket nagar", "aiims bhopal", "साकेत नगर"],
    },
}

DEFAULT_BHOPAL_CENTER = (23.2599, 77.4126)


def _deterministic_jitter(seed_text: str) -> Tuple[float, float]:
    """
    Generate a small, repeatable coordinate offset from the locality+landmark
    so multiple complaints in the same area do not stack on one exact map pin.
    """
    digest = hashlib.md5(seed_text.encode("utf-8")).hexdigest()
    lat_fraction = int(digest[:4], 16) / 65535.0 - 0.5
    lng_fraction = int(digest[4:8], 16) / 65535.0 - 0.5
    return round(lat_fraction * 0.008, 6), round(lng_fraction * 0.008, 6)


def resolve_bhopal_location(
    locality: str,
    landmark: str = "",
    latitude: float | None = None,
    longitude: float | None = None,
) -> dict:
    cleaned_locality = (locality or "").strip()
    normalized_locality = cleaned_locality.lower()

    matched_name = None
    matched_info = None

    for canonical_name, info in BHOPAL_LOCALITIES.items():
        if normalized_locality == canonical_name.lower() or any(
            alias in normalized_locality for alias in info["aliases"]
        ):
            matched_name = canonical_name
            matched_info = info
            break

    if matched_info:
        base_lat = matched_info["lat"]
        base_lng = matched_info["lng"]
        zone = matched_info["zone"]
        canonical_locality = matched_name
    else:
        # Unknown locality inside Bhopal: place near city center with deterministic offset
        base_lat, base_lng = DEFAULT_BHOPAL_CENTER
        zone = "Bhopal Municipal Area"
        canonical_locality = cleaned_locality or "Bhopal Central"

    if latitude is not None and longitude is not None:
        final_lat = float(latitude)
        final_lng = float(longitude)
    else:
        lat_offset, lng_offset = _deterministic_jitter(f"{canonical_locality}:{landmark}")
        final_lat = round(base_lat + lat_offset, 6)
        final_lng = round(base_lng + lng_offset, 6)

    return {
        "locality": canonical_locality,
        "zone": zone,
        "latitude": final_lat,
        "longitude": final_lng,
    }


def list_localities() -> list[dict]:
    return [
        {
            "name": name,
            "name_hi": info["hi"],
            "zone": info["zone"],
            "latitude": info["lat"],
            "longitude": info["lng"],
        }
        for name, info in BHOPAL_LOCALITIES.items()
    ]
