import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { Search, LocateFixed, Wifi, Plus, ShieldCheck, MapPin, Menu, LogOut } from "lucide-react";

type SignedInUser = { email: string; name: string; picture: string };

let mapsLibraryPromise: Promise<google.maps.MapsLibrary> | null = null;

function loadGoogleMaps(apiKey: string) {
  if (!mapsLibraryPromise) {
    setOptions({ key: apiKey, v: "weekly" });
    mapsLibraryPromise = importLibrary("maps") as Promise<google.maps.MapsLibrary>;
  }
  return mapsLibraryPromise;
}

const koreaCenter = { lat: 36.35, lng: 127.85 };

const darkMapStyle: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#202c3b" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#a8b7c9" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#202c3b" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#46566b" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#263648" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#91a3b8" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#35465b" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#263648" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#304157" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#111d2b" }] }
];

export default function App() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mapError, setMapError] = useState("");
  const [signedInUser, setSignedInUser] = useState<SignedInUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : { authenticated: false })
      .then((data) => {
        if (!cancelled && data.authenticated && data.user) setSignedInUser(data.user as SignedInUser);
      })
      .catch(() => {
        if (!cancelled) setAuthError("로그인 상태를 확인하지 못했습니다.");
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    const params = new URLSearchParams(window.location.search);
    if (params.get("login") === "failed") setAuthError("Google 로그인에 실패했습니다. 다시 시도해 주세요.");
    if (params.has("login")) {
      params.delete("login");
      const cleanUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      window.history.replaceState({}, "", cleanUrl);
    }
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const element = mapElement.current;
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    if (!element) return;
    if (!apiKey) {
      setMapError("Google Maps API 키가 설정되지 않았습니다.");
      return;
    }

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    loadGoogleMaps(apiKey)
      .then(({ Map }) => {
        if (cancelled || !mapElement.current) return;

        const map = new Map(mapElement.current, {
          center: koreaCenter,
          zoom: 7,
          minZoom: 6,
          maxZoom: 20,
          styles: darkMapStyle,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: "greedy"
        });

        mapRef.current = map;
        resizeObserver = new ResizeObserver(() => {
          google.maps.event.trigger(map, "resize");
          map.setCenter(koreaCenter);
        });
        resizeObserver.observe(element);
      })
      .catch((error: unknown) => {
        console.error("Google Maps loading failed:", error);
        if (!cancelled) setMapError("지도를 불러오지 못했습니다. API 키와 Google Cloud 설정을 확인해 주세요.");
      });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mapRef.current = null;
    };
  }, []);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    window.alert("장소 검색 기능은 다음 단계에서 연결할 예정입니다.");
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      setSignedInUser(null);
    } catch {
      setAuthError("로그아웃에 실패했습니다. 다시 시도해 주세요.");
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="WiFi Map Korea 홈">
          <span className="brand-icon"><Wifi size={22} /></span>
          <span>WiFi Map <b>Korea</b></span>
        </a>
        <form className="search" onSubmit={search}>
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="지역, 장소 또는 Wi-Fi 이름 검색" />
          <button type="submit">검색</button>
        </form>
        <nav className={menuOpen ? "nav open" : "nav"}>
          <a href="#map">지도</a>
          <a href="#guide">이용 안내</a>
          {signedInUser ? (
            <div className="account-menu">
              <span className="account-name" title={signedInUser.email}>{signedInUser.name || signedInUser.email}</span>
              <button className="login-button" onClick={logout}><LogOut size={14} /> 로그아웃</button>
            </div>
          ) : (
            <button className="login-button" disabled={authLoading} onClick={() => { window.location.assign("/api/auth/google"); }}>
              {authLoading ? "확인 중..." : "Google로 로그인"}
            </button>
          )}
        </nav>
        <button className="mobile-menu" aria-label="메뉴" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button>
      </header>
      {authError && <div className="auth-error" role="alert">{authError}</div>}

      <section className="workspace" id="map">
        <aside className="sidebar">
          <div className="eyebrow"><span className="live-dot" /> SOUTH KOREA</div>
          <h1>가까운 공공<br /><span>Wi-Fi를 찾아보세요.</span></h1>
          <p className="intro">카페, 식당, 공공시설에서 제공하는 게스트 Wi-Fi 정보를 한곳에서 확인해 보세요.</p>
          <div className="notice">
            <ShieldCheck size={19} />
            <p><b>공개 허용된 Wi-Fi만</b><br />개인·직원 전용 네트워크는 등록할 수 없습니다.</p>
          </div>
          <div className="empty-state">
            <div className="empty-icon"><MapPin size={22} /></div>
            <b>아직 등록된 Wi-Fi가 없습니다.</b>
            <span>장소를 검색하거나 첫 번째 공공 Wi-Fi를 등록해 주세요.</span>
          </div>
          <button className="add-button" onClick={() => window.alert("Wi-Fi 등록 기능은 로그인 및 데이터베이스 연결 후 이용하실 수 있습니다.")}>
            <Plus size={18} /> 공공 Wi-Fi 등록하기
          </button>
          <p className="sidebar-foot">등록된 정보는 관리자 확인 후 지도에 공개됩니다.</p>
        </aside>

        <div className="map-wrap">
          <div ref={mapElement} className="map" role="application" aria-label="대한민국 Google 지도" />
          {mapError && <div className="map-error" role="alert">{mapError}</div>}
          <div className="map-label"><span className="map-pulse" /> 대한민국 지도</div>
          <button className="locate-button" aria-label="대한민국 전체 보기" onClick={() => {
            mapRef.current?.setCenter(koreaCenter);
            mapRef.current?.setZoom(7);
          }}>
            <LocateFixed size={19} />
          </button>
          <div className="map-legend"><span className="legend-dot" /> 승인된 공공 Wi-Fi</div>
        </div>
      </section>

      <footer id="guide">
        <span>© 2026 WiFi Map Korea</span>
        <span>Google Maps 기반 지도 · 공개 게스트 Wi-Fi 전용</span>
      </footer>
    </main>
  );
}
