import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Search, LocateFixed, Wifi, Plus, ShieldCheck, MapPin, Menu } from "lucide-react";

export default function App() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!mapElement.current || mapRef.current) return;

    const map = L.map(mapElement.current, {
      zoomControl: false,
      scrollWheelZoom: true
    }).setView([36.35, 127.85], 7);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    // Place search will be connected to a geocoding service in the next setup step.
    window.alert("장소 검색 기능은 다음 단계에서 연결할게요.");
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
          <button className="login-button" onClick={() => window.alert("로그인은 Supabase 연결 단계에서 추가할게요.")}>로그인</button>
        </nav>
        <button className="mobile-menu" aria-label="메뉴" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button>
      </header>

      <section className="workspace" id="map">
        <aside className="sidebar">
          <div className="eyebrow"><span className="live-dot" /> SOUTH KOREA</div>
          <h1>가까운 공공<br /><span>Wi-Fi를 찾아봐.</span></h1>
          <p className="intro">카페, 식당, 공공시설에서 제공하는 게스트 Wi-Fi 정보를 한곳에서 확인해.</p>
          <div className="notice">
            <ShieldCheck size={19} />
            <p><b>공개 허용된 Wi-Fi만</b><br />개인·직원 전용 네트워크는 등록할 수 없어.</p>
          </div>
          <div className="empty-state">
            <div className="empty-icon"><MapPin size={22} /></div>
            <b>아직 등록된 Wi-Fi가 없어</b>
            <span>장소를 검색하거나 첫 번째 공공 Wi-Fi를 등록해 줘.</span>
          </div>
          <button className="add-button" onClick={() => window.alert("Wi-Fi 등록은 로그인과 데이터베이스 연결 후 열릴 예정이야.")}>
            <Plus size={18} /> 공공 Wi-Fi 등록하기
          </button>
          <p className="sidebar-foot">등록된 정보는 관리자 확인 후 지도에 공개돼.</p>
        </aside>

        <div className="map-wrap">
          <div ref={mapElement} className="map" />
          <div className="map-label"><span className="map-pulse" /> 대한민국 지도</div>
          <button className="locate-button" aria-label="대한민국 전체 보기" onClick={() => mapRef.current?.setView([36.35, 127.85], 7)}>
            <LocateFixed size={19} />
          </button>
          <div className="map-legend"><span className="legend-dot" /> 승인된 공공 Wi-Fi</div>
        </div>
      </section>

      <footer id="guide">
        <span>© 2026 WiFi Map Korea</span>
        <span>OpenStreetMap 기반 지도 · 공개 게스트 Wi-Fi 전용</span>
      </footer>
    </main>
  );
}