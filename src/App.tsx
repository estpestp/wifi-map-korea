import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { Search, LocateFixed, Wifi, Plus, ShieldCheck, MapPin, Menu, LogOut, X, MapPinned, Copy, CheckCircle2 } from "lucide-react";
import { supabase } from "./lib/supabase";

type SignedInUser = { email: string; name: string; picture: string };
type WifiNetwork = {
  id: string;
  ssid: string;
  place_name: string;
  address: string;
  latitude: number;
  longitude: number;
  security_type: "open" | "wpa2" | "wpa3" | "unknown";
  description: string | null;
  created_at: string;
};
type WifiForm = {
  ssid: string;
  place_name: string;
  address: string;
  latitude: string;
  longitude: string;
  security_type: "open" | "wpa2" | "wpa3" | "unknown";
  wifi_password: string;
  description: string;
  public_guest: boolean;
};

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

const initialForm: WifiForm = {
  ssid: "", place_name: "", address: "", latitude: "", longitude: "",
  security_type: "wpa2", wifi_password: "", description: "", public_guest: false
};

export default function App() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mapError, setMapError] = useState("");
  const [signedInUser, setSignedInUser] = useState<SignedInUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [loadingNetworks, setLoadingNetworks] = useState(true);
  const [dataError, setDataError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [pickingLocation, setPickingLocation] = useState(false);
  const [form, setForm] = useState<WifiForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [notice, setNotice] = useState("");

  const filteredNetworks = useMemo(() => {
    const term = appliedQuery.trim().toLocaleLowerCase();
    if (!term) return networks;
    return networks.filter((item) =>
      [item.ssid, item.place_name, item.address, item.description ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(term))
    );
  }, [networks, appliedQuery]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : { authenticated: false })
      .then((data) => {
        if (!cancelled && data.authenticated && data.user) setSignedInUser(data.user as SignedInUser);
      })
      .catch(() => { if (!cancelled) setAuthError("로그인 상태를 확인하지 못했습니다."); })
      .finally(() => { if (!cancelled) setAuthLoading(false); });

    const params = new URLSearchParams(window.location.search);
    if (params.get("login") === "failed") setAuthError("Google 로그인에 실패했습니다. 다시 시도해 주세요.");
    if (params.has("login")) {
      params.delete("login");
      const cleanUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      window.history.replaceState({}, "", cleanUrl);
    }
    return () => { cancelled = true; };
  }, []);

  const loadNetworks = async () => {
    setLoadingNetworks(true);
    setDataError("");
    const { data, error } = await supabase
      .from("wifi_networks")
      .select("id,ssid,place_name,address,latitude,longitude,security_type,description,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) setDataError("Wi-Fi 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.");
    else setNetworks((data ?? []) as WifiNetwork[]);
    setLoadingNetworks(false);
  };

  useEffect(() => { void loadNetworks(); }, []);

  useEffect(() => {
    const element = mapElement.current;
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!element) return;
    if (!apiKey) { setMapError("Google Maps API 키가 설정되지 않았습니다."); return; }

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    loadGoogleMaps(apiKey)
      .then(({ Map }) => {
        if (cancelled || !mapElement.current) return;
        const map = new Map(mapElement.current, {
          center: koreaCenter, zoom: 7, minZoom: 6, maxZoom: 20,
          styles: darkMapStyle, mapTypeControl: false, streetViewControl: false,
          fullscreenControl: false, zoomControl: true, clickableIcons: false,
          gestureHandling: "greedy"
        });
        mapRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        resizeObserver = new ResizeObserver(() => google.maps.event.trigger(map, "resize"));
        resizeObserver.observe(element);
        setMapReady(true);
      })
      .catch((error: unknown) => {
        console.error("Google Maps loading failed:", error);
        if (!cancelled) setMapError("지도를 불러오지 못했습니다. Google Cloud 설정을 확인해 주세요.");
      });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  const showNetwork = (network: WifiNetwork, marker?: google.maps.Marker) => {
    setSelectedId(network.id);
    const map = mapRef.current;
    const infoWindow = infoWindowRef.current;
    if (!map || !infoWindow) return;
    if (marker) infoWindow.open({ map, anchor: marker });
    else {
      map.panTo({ lat: network.latitude, lng: network.longitude });
      map.setZoom(Math.max(map.getZoom() ?? 14, 15));
    }

    const root = document.createElement("div");
    root.className = "wifi-info";
    const title = document.createElement("strong");
    title.textContent = network.place_name;
    const ssid = document.createElement("div");
    ssid.className = "wifi-info-ssid";
    ssid.textContent = network.ssid;
    const address = document.createElement("p");
    address.textContent = network.address;
    const security = document.createElement("span");
    security.className = "wifi-info-security";
    security.textContent = network.security_type === "open" ? "개방형 네트워크" : network.security_type.toUpperCase();
    root.append(title, ssid, address, security);
    if (network.description) {
      const description = document.createElement("p");
      description.textContent = network.description;
      root.append(description);
    }
    const passwordButton = document.createElement("button");
    passwordButton.type = "button";
    passwordButton.className = "wifi-password-button";
    passwordButton.textContent = "비밀번호 확인 및 복사";
    passwordButton.addEventListener("click", async () => {
      passwordButton.disabled = true;
      passwordButton.textContent = "확인 중...";
      try {
        const response = await fetch("/api/wifi/password", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wifiId: network.id })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "비밀번호를 확인하지 못했습니다.");
        const password = String(result.password ?? "");
        if (!password) {
          passwordButton.textContent = network.security_type === "open" ? "비밀번호 없는 네트워크" : "등록된 비밀번호 없음";
        } else {
          await navigator.clipboard.writeText(password);
          passwordButton.textContent = "복사 완료";
        }
      } catch (error) {
        passwordButton.textContent = error instanceof Error ? error.message : "복사 실패";
      } finally {
        passwordButton.disabled = false;
      }
    });
    root.append(passwordButton);
    infoWindow.setContent(root);
    if (!marker) infoWindow.open({ map });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="56" viewBox="0 0 48 56"><path d="M24 2C11.8 2 2 11.8 2 24c0 15 22 30 22 30s22-15 22-30C46 11.8 36.2 2 24 2Z" fill="#69b8ff" stroke="#eaf6ff" stroke-width="2"/><path d="M12 21c6.7-6.5 17.3-6.5 24 0M16.5 26c4.2-4.1 10.8-4.1 15 0M21 31c1.7-1.6 4.3-1.6 6 0" fill="none" stroke="#10253d" stroke-width="2.7" stroke-linecap="round"/><circle cx="24" cy="36" r="2" fill="#10253d"/></svg>';
    const iconUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(iconSvg);
    filteredNetworks.forEach((network) => {
      const marker = new google.maps.Marker({
        map, position: { lat: network.latitude, lng: network.longitude },
        title: network.place_name + " · " + network.ssid,
        icon: { url: iconUrl, scaledSize: new google.maps.Size(36, 42), anchor: new google.maps.Point(18, 40) }
      });
      marker.addListener("click", () => showNetwork(network, marker));
      markersRef.current.push(marker);
    });
  }, [filteredNetworks, mapReady]);

  useEffect(() => {
    if (!pickingLocation || !mapReady || !mapRef.current) return;
    const listener = mapRef.current.addListener("click", (event: google.maps.MapMouseEvent) => {
      if (!event.latLng) return;
      const latitude = event.latLng.lat();
      const longitude = event.latLng.lng();
      setForm((old) => ({ ...old, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) }));
      setPickingLocation(false);
      setRegisterOpen(true);
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
        if (status === "OK" && results?.[0]) {
          setForm((old) => ({ ...old, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6), address: old.address || results[0].formatted_address }));
        }
      });
    });
    return () => listener.remove();
  }, [pickingLocation, mapReady]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    setAppliedQuery(value);
    setSelectedId("");
    if (!value || !mapRef.current) return;
    const matches = networks.filter((item) =>
      [item.ssid, item.place_name, item.address, item.description ?? ""].some((field) => field.toLocaleLowerCase().includes(value.toLocaleLowerCase()))
    );
    if (matches.length === 1) showNetwork(matches[0]);
    else if (matches.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      matches.forEach((item) => bounds.extend({ lat: item.latitude, lng: item.longitude }));
      mapRef.current.fitBounds(bounds);
    } else {
      new google.maps.Geocoder().geocode({ address: value + ", South Korea" }, (results, status) => {
        if (status === "OK" && results?.[0]) {
          mapRef.current?.panTo(results[0].geometry.location);
          mapRef.current?.setZoom(13);
        }
      });
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      setSignedInUser(null);
    } catch {
      setAuthError("로그아웃에 실패했습니다. 다시 시도해 주세요.");
    }
  };

  const openRegistration = () => {
    if (!signedInUser) {
      setAuthError("Wi-Fi 등록은 Google 로그인 후 이용할 수 있습니다.");
      return;
    }
    setSubmitMessage("");
    setForm(initialForm);
    setRegisterOpen(true);
  };

  const submitRegistration = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.latitude || !form.longitude) {
      setSubmitMessage("지도에서 위치를 먼저 선택해 주세요.");
      return;
    }
    if (!form.public_guest) {
      setSubmitMessage("공개 게스트 Wi-Fi 제공 장소인지 확인해 주세요.");
      return;
    }
    setSubmitting(true);
    setSubmitMessage("");
    try {
      const response = await fetch("/api/wifi/submit", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ssid: form.ssid, place_name: form.place_name, address: form.address,
          latitude: Number(form.latitude), longitude: Number(form.longitude),
          security_type: form.security_type,
          wifi_password: form.security_type === "open" ? "" : form.wifi_password,
          description: form.description, public_guest: form.public_guest
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "등록에 실패했습니다.");
      setRegisterOpen(false);
      setForm(initialForm);
      setNotice("등록 요청이 접수됐어. 관리자 승인 후 지도에 표시돼.");
      window.setTimeout(() => setNotice(""), 5000);
    } catch (error) {
      setSubmitMessage(error instanceof Error ? error.message : "등록에 실패했습니다.");
    } finally {
      setSubmitting(false);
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
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="지역, 장소 또는 Wi-Fi 이름 검색" aria-label="Wi-Fi 검색" />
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
            <button className="login-button" disabled={authLoading} onClick={() => window.location.assign("/api/auth/google")}>
              {authLoading ? "확인 중..." : "Google로 로그인"}
            </button>
          )}
        </nav>
        <button className="mobile-menu" aria-label="메뉴" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button>
      </header>
      {authError && <div className="auth-error" role="alert">{authError}</div>}
      {notice && <div className="success-notice"><CheckCircle2 size={16} /> {notice}</div>}

      <section className="workspace" id="map">
        <aside className="sidebar">
          <div className="eyebrow"><span className="live-dot" /> SOUTH KOREA · PUBLIC GUEST WI-FI</div>
          <h1>가까운 공공<br /><span>Wi-Fi를 찾아보세요.</span></h1>
          <p className="intro">카페, 식당, 공공시설에서 공개적으로 제공하는 게스트 Wi-Fi를 찾아보세요.</p>
          <div className="notice">
            <ShieldCheck size={19} />
            <p><b>공개 허용된 Wi-Fi만</b><br />개인·직원 전용 네트워크는 등록할 수 없습니다.</p>
          </div>

          <div className="list-heading">
            <div><b>주변 공공 Wi-Fi</b><span>{loadingNetworks ? "불러오는 중" : `${filteredNetworks.length}개`}</span></div>
            <button type="button" onClick={() => void loadNetworks()} aria-label="목록 새로고침">새로고침</button>
          </div>
          {dataError && <p className="list-error">{dataError}</p>}
          {!loadingNetworks && !dataError && filteredNetworks.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon"><MapPin size={22} /></div>
              <b>{appliedQuery ? "검색 결과가 없습니다." : "아직 등록된 Wi-Fi가 없습니다."}</b>
              <span>{appliedQuery ? "다른 지역이나 Wi-Fi 이름으로 검색해 보세요." : "첫 번째 공공 게스트 Wi-Fi를 등록해 주세요."}</span>
            </div>
          )}
          <div className="wifi-list">
            {filteredNetworks.map((network) => (
              <button key={network.id} type="button" className={selectedId === network.id ? "wifi-list-item selected" : "wifi-list-item"} onClick={() => showNetwork(network)}>
                <span className="wifi-list-icon"><Wifi size={18} /></span>
                <span className="wifi-list-copy"><b>{network.place_name}</b><strong>{network.ssid}</strong><small>{network.address}</small></span>
                <span className="wifi-list-arrow">›</span>
              </button>
            ))}
          </div>
          <button className="add-button" onClick={openRegistration}><Plus size={18} /> 공공 Wi-Fi 등록하기</button>
          <p className="sidebar-foot">새로 등록된 정보는 관리자 확인 후 공개됩니다.</p>
        </aside>

        <div className="map-wrap">
          <div ref={mapElement} className="map" role="application" aria-label="대한민국 공공 Wi-Fi 지도" />
          {mapError && <div className="map-error" role="alert">{mapError}</div>}
          {pickingLocation && <div className="pick-location-banner">지도에서 Wi-Fi가 설치된 위치를 눌러줘. <button onClick={() => { setPickingLocation(false); setRegisterOpen(true); }}>취소</button></div>}
          <div className="map-label"><span className="map-pulse" /> 승인된 Wi-Fi {networks.length}개</div>
          <button className="locate-button" aria-label="대한민국 전체 보기" onClick={() => { mapRef.current?.setCenter(koreaCenter); mapRef.current?.setZoom(7); }}>
            <LocateFixed size={19} />
          </button>
          <div className="map-legend"><span className="legend-dot" /> 승인된 공공 Wi-Fi</div>
        </div>
      </section>

      <section className="ad-section" aria-label="광고 영역">
        <div className="ad-slot">
          <span className="ad-label">ADVERTISEMENT</span>
          <div className="ad-placeholder">
            <span className="ad-placeholder-title">광고 영역</span>
            <span className="ad-placeholder-copy">Google AdSense 광고가 표시될 공간입니다.</span>
          </div>
        </div>
      </section>

      <footer id="guide">
        <span>© 2026 WiFi Map Korea</span>
        <span>공개 게스트 Wi-Fi 전용 · 등록 정보는 관리자 승인 후 공개</span>
      </footer>

      {registerOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRegisterOpen(false); }}>
          <section className="register-modal" role="dialog" aria-modal="true" aria-labelledby="register-title">
            <div className="modal-heading">
              <div><span className="modal-kicker">COMMUNITY SUBMISSION</span><h2 id="register-title">공공 Wi-Fi 등록</h2></div>
              <button className="modal-close" type="button" onClick={() => setRegisterOpen(false)} aria-label="닫기"><X size={20} /></button>
            </div>
            <p className="modal-description">장소에서 일반 방문객에게 공개한 게스트 Wi-Fi만 등록해 주세요.</p>
            <form className="register-form" onSubmit={submitRegistration}>
              <label>장소명<input required maxLength={200} value={form.place_name} onChange={(e) => setForm({ ...form, place_name: e.target.value })} placeholder="예: ○○ 카페" /></label>
              <label>Wi-Fi 이름(SSID)<input required maxLength={128} value={form.ssid} onChange={(e) => setForm({ ...form, ssid: e.target.value })} placeholder="예: Cafe_Guest" /></label>
              <label>주소<input required maxLength={500} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="지도에서 위치를 선택해 주세요" /></label>
              <button className="pick-location-button" type="button" onClick={() => { setRegisterOpen(false); setPickingLocation(true); setSubmitMessage(""); }}>
                <MapPinned size={17} /> 지도에서 위치 선택
              </button>
              {form.latitude && form.longitude && <p className="coordinate-note">선택한 위치: {form.latitude}, {form.longitude}</p>}
              <label>보안 방식
                <select value={form.security_type} onChange={(e) => setForm({ ...form, security_type: e.target.value as WifiForm["security_type"], wifi_password: e.target.value === "open" ? "" : form.wifi_password })}>
                  <option value="open">개방형(비밀번호 없음)</option>
                  <option value="wpa2">WPA2</option>
                  <option value="wpa3">WPA3</option>
                  <option value="unknown">잘 모르겠음</option>
                </select>
              </label>
              {form.security_type !== "open" && <label>Wi-Fi 비밀번호<input type="password" maxLength={128} autoComplete="off" value={form.wifi_password} onChange={(e) => setForm({ ...form, wifi_password: e.target.value })} placeholder="공개 게스트 비밀번호(선택)" /></label>}
              <label>설명(선택)<textarea maxLength={500} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="예: 매장 이용 고객에게 제공되는 Wi-Fi" /></label>
              <label className="public-confirm"><input type="checkbox" checked={form.public_guest} onChange={(e) => setForm({ ...form, public_guest: e.target.checked })} /> 이 Wi-Fi는 장소 운영자가 일반 방문객에게 공개적으로 제공한 게스트 네트워크입니다.</label>
              {submitMessage && <p className="form-error" role="alert">{submitMessage}</p>}
              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setRegisterOpen(false)}>취소</button>
                <button type="submit" className="submit-button" disabled={submitting}>{submitting ? "등록 중..." : "검토 요청하기"}</button>
              </div>
              <p className="approval-note"><ShieldCheck size={14} /> 등록 즉시 공개되지 않으며 관리자 승인 후 지도에 표시됩니다.</p>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
