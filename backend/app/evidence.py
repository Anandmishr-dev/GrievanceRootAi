from typing import List, Optional
import xml.etree.ElementTree as ET

from app.config import get_settings

# Clearly labelled synthetic demo evidence records.
# Never presents fabricated news URLs or real news organizations.
SYNTHETIC_DEMO_EVIDENCE = [
    {
        "evidence_id": "DEMO-EVID-001",
        "title": "Synthetic Municipal Bulletin: Kolar Distribution Line Valve Maintenance Scheduled",
        "title_hi": "कृत्रिम डेमो सूचना: कोलार जल वितरण लाइन वाल्व मरम्मत कार्य",
        "summary": "Demo engineering log noting pressure drops and turbidity risks during older distribution valve replacement near Kolar Road Sectors A-C.",
        "summary_hi": "कोलार रोड सेक्टर A-C में पुरानी जल वितरण लाइन वाल्व मरम्मत के दौरान कम दबाव और गंदे पानी की संभावना से जुड़ा सिंथेटिक डेमो लॉग।",
        "locality": "Kolar Road",
        "category": "water",
        "published_date": "2026-11-24",
        "source_label": "Synthetic Demo Municipal Notice (No Live Feed)",
        "is_synthetic_demo": True,
        "url": None,
    },
    {
        "evidence_id": "DEMO-EVID-002",
        "title": "Synthetic Traffic & PWD Advisory: Heavy Vehicle Diversion near MP Nagar Zone-2",
        "title_hi": "कृत्रिम डेमो सूचना: एमपी नगर ज़ोन-2 में भारी वाहन डायवर्जन और सड़क सतह क्षति",
        "summary": "Demo civic digest referencing water-accumulated asphalt wear near MP Nagar Zone-2 & Habibganj underpass approach.",
        "summary_hi": "एमपी नगर ज़ोन-2 और हबीबगंज अंडरपास के पास जलभराव से डामर सड़क को नुकसान से जुड़ा सिंथेटिक डेमो रिकॉर्ड।",
        "locality": "MP Nagar",
        "category": "roads",
        "published_date": "2026-11-25",
        "source_label": "Synthetic Demo Civic Advisory (No Live Feed)",
        "is_synthetic_demo": True,
        "url": None,
    },
    {
        "evidence_id": "DEMO-EVID-003",
        "title": "Synthetic Sanitation Log: Pre-Winter Storm Drain Desilting Backlog in Old City",
        "title_hi": "कृत्रिम डेमो लॉग: पुराने भोपाल में नाली गाद सफाई बकाया",
        "summary": "Demo municipal ward note highlighting silt accumulation and narrow culvert bottlenecks around Chowk Bazaar and Jahangirabad.",
        "summary_hi": "चौक बाज़ार और जहांगीराबाद के संकरे नालों में गाद जमा होने से संबंधित सिंथेटिक डेमो वार्ड नोट।",
        "locality": "Old Bhopal (Chowk Bazaar)",
        "category": "drainage",
        "published_date": "2026-11-23",
        "source_label": "Synthetic Demo Ward Log (No Live Feed)",
        "is_synthetic_demo": True,
        "url": None,
    },
    {
        "evidence_id": "DEMO-EVID-004",
        "title": "Synthetic Grid Maintenance Note: Feeder Line Tripping on Ayodhya Bypass",
        "title_hi": "कृत्रिम डेमो सूचना: अयोध्या बायपास फीडर लाइन ट्रिपिंग",
        "summary": "Demo utility status memo pointing to overhead cable faults and streetlight timer failures along Ayodhya Nagar stretch.",
        "summary_hi": "अयोध्या नगर मार्ग पर स्ट्रीटलाइट टाइमर और केबल फॉल्ट से संबंधित सिंथेटिक डेमो नोट।",
        "locality": "Ayodhya Nagar",
        "category": "electricity",
        "published_date": "2026-11-26",
        "source_label": "Synthetic Demo Utility Note (No Live Feed)",
        "is_synthetic_demo": True,
        "url": None,
    },
    {
        "evidence_id": "DEMO-EVID-005",
        "title": "Synthetic Civic Patrol Note: Dark Stretch Safety Audit near Bairagarh Station Road",
        "title_hi": "कृत्रिम डेमो नोट: बैरागढ़ स्टेशन रोड पर अंधेरे हिस्से का सुरक्षा ऑडिट",
        "summary": "Demo municipal safety note flagging unlit pedestrian stretches and non-functional high-mast lamps near Bairagarh.",
        "summary_hi": "बैरागढ़ के पास पैदल मार्ग पर बंद स्ट्रीटलाइट्स से जुड़ा सिंथेटिक डेमो सुरक्षा नोट।",
        "locality": "Bairagarh (Sant Hirdaram Nagar)",
        "category": "public safety",
        "published_date": "2026-11-22",
        "source_label": "Synthetic Demo Safety Log (No Live Feed)",
        "is_synthetic_demo": True,
        "url": None,
    },
]


def _fetch_optional_live_rss(query: str) -> List[dict]:
    """
    Optional live RSS lookup (only runs when ENABLE_LIVE_EVIDENCE=true).
    Never invents articles or URLs if unavailable or offline.
    """
    settings = get_settings()
    if not settings.enable_live_evidence:
        return []

    rss_url = f"https://news.google.com/rss/search?q={query}&hl=en-IN&gl=IN&ceid=IN:en"
    try:
        import httpx

        with httpx.Client(timeout=4.0) as client:
            response = client.get(rss_url)
            response.raise_for_status()
        root = ET.fromstring(response.text)
        items = []
        for index, item in enumerate(root.findall(".//item")[:3]):
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()
            if title and link:
                items.append(
                    {
                        "evidence_id": f"LIVE-RSS-{index + 1}",
                        "title": title,
                        "title_hi": title,
                        "summary": "Live RSS search result matching local Bhopal civic keywords.",
                        "summary_hi": "भोपाल स्थानीय कीवर्ड से मेल खाने वाला लाइव RSS समाचार परिणाम।",
                        "locality": "Bhopal",
                        "category": "general",
                        "published_date": pub_date[:16],
                        "source_label": "Live Public RSS Feed",
                        "is_synthetic_demo": False,
                        "url": link,
                    }
                )
        return items
    except Exception:
        return []


def search_evidence(
    locality: Optional[str] = None,
    category: Optional[str] = None,
) -> dict:
    """
    Returns relevant external/local civic evidence records.
    By default uses clearly labelled synthetic demo data when external APIs are disabled/unavailable.
    """
    matches = []
    for item in SYNTHETIC_DEMO_EVIDENCE:
        matches_locality = (
            not locality
            or locality.lower() in item["locality"].lower()
            or item["locality"].lower() in locality.lower()
        )
        matches_category = not category or item["category"] == category
        if matches_locality and matches_category:
            matches.append(item)

    # If exact locality+category didn't match, still surface category-relevant demo evidence when asked
    if not matches and category:
        matches = [item for item in SYNTHETIC_DEMO_EVIDENCE if item["category"] == category]

    if not matches and not locality and not category:
        matches = list(SYNTHETIC_DEMO_EVIDENCE)

    live_items = []
    if locality or category:
        search_query = f"Bhopal {locality or ''} {category or ''} municipal".strip().replace(" ", "+")
        live_items = _fetch_optional_live_rss(search_query)

    combined = live_items + matches
    return {
        "mode": "live_rss_plus_demo" if live_items else "synthetic_demo_only",
        "disclaimer": (
            "External news/government API credentials are not configured; items marked "
            "'Synthetic Demo' are illustrative civic records created for evaluation and not real news articles."
            if not live_items
            else "Includes live RSS results alongside clearly labelled synthetic demo records."
        ),
        "disclaimer_hi": (
            "बाहरी समाचार या सरकारी API कॉन्फ़िगर नहीं है; 'Synthetic Demo' चिह्नित प्रविष्टियाँ केवल मूल्यांकन के लिए कृत्रिम उदाहरण हैं।"
        ),
        "items": combined,
    }
