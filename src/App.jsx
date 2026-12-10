import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import MapPlusWorkbench from './pages/MapPlusWorkbench.jsx'
import { MAPPLUS_WONDERS_ENABLED } from './map-landmarks.js'
const MapPage = lazy(() => import('./pages/MapPage.jsx'))
const EncyclopediaPage = lazy(() => import('./pages/EncyclopediaPage.jsx'))
const MapMigrationPage = lazy(() => import('./pages/MapMigrationPage.jsx'))
const MapPainterPage = lazy(() => import('./pages/MapPainterPage.jsx'))
const MapWaterEditorPage = lazy(() => import('./pages/MapWaterEditorPage.jsx'))
const MapCopyEditor = lazy(() => import('./pages/MapCopyEditor.jsx'))
const CountryDescriptionsPage = lazy(() => import('./pages/CountryDescriptionsPage.jsx'))
const FunctionsPage = lazy(() => import('./pages/FunctionsPage.jsx'))
const BadgePage = lazy(() => import('./pages/BadgePage.jsx'))

export default function App() {
  const location = useLocation()
  const search = location.search
  const encyclopedia = <ErrorBoundary><Suspense fallback={null}><EncyclopediaPage /></Suspense></ErrorBoundary>
  const map = location.state?.fromAtlasGallery
    ? <ErrorBoundary><Suspense fallback={null}><EncyclopediaPage renderMap={(close, ready) =>
      <MapPage mapPlus onClose={close} onPresentationReady={ready} />} /></Suspense></ErrorBoundary>
    : <ErrorBoundary><Suspense fallback={null}><MapPage key="mapplus" mapPlus /></Suspense></ErrorBoundary>
  return (
    <Routes>
      {/* 正式内容页 */}
      <Route path="/" element={<Navigate to="/encyclopedia/" replace />} />
      <Route path="/encyclopedia" element={encyclopedia} />
      <Route path="/encyclopedia/gallery" element={<Navigate to="/map/" replace />} />
      <Route path="/encyclopedia/:nodeId" element={encyclopedia} />
      <Route path="/map" element={<ErrorBoundary><Suspense fallback={null}><MapPage /></Suspense></ErrorBoundary>} />
      <Route path="/mapplus" element={map} />

      {/* 工具页规范路由：/studio/* （聚合门户 /studio/ 由 Nginx 直接服务 studio/index.html） */}
      <Route element={<MapPlusWorkbench />}>
        <Route path="/studio/mapplus/copy" element={import.meta.env.DEV ? <ErrorBoundary><Suspense fallback={<div>正在打开文案室…</div>}><MapCopyEditor /></Suspense></ErrorBoundary> : <Navigate to="/studio/mapplus/migrate" replace />} />
        <Route path="/studio/mapplus/descriptions" element={<ErrorBoundary><Suspense fallback={<div>正在打开简介对照…</div>}><CountryDescriptionsPage /></Suspense></ErrorBoundary>} />
        <Route path="/studio/mapplus/migrate" element={<ErrorBoundary><Suspense fallback={null}><MapMigrationPage /></Suspense></ErrorBoundary>} />
        <Route path="/studio/mapplus/paint" element={<ErrorBoundary><Suspense fallback={<div>正在打开涂色工作台…</div>}><MapPainterPage key="mapplus" mapPlus /></Suspense></ErrorBoundary>} />
      </Route>
      <Route path="/studio/mapplus/water" element={<ErrorBoundary><Suspense fallback={null}><MapWaterEditorPage /></Suspense></ErrorBoundary>} />
      <Route path="/studio/functions/badge" element={<ErrorBoundary><Suspense fallback={null}><BadgePage /></Suspense></ErrorBoundary>} />
      <Route path="/studio/functions/*" element={<ErrorBoundary><Suspense fallback={null}><FunctionsPage /></Suspense></ErrorBoundary>} />
      <Route path="/studio/painter" element={<ErrorBoundary><Suspense fallback={<div>正在打开涂色工作台…</div>}><MapPainterPage /></Suspense></ErrorBoundary>} />
      <Route path="/studio/painter/*" element={<ErrorBoundary><Suspense fallback={<div>正在打开涂色工作台…</div>}><MapPainterPage /></Suspense></ErrorBoundary>} />

      {/* 旧路径：统一重定向到 /studio/* 规范路径，保留 query 参数 */}
      <Route path="/functions/badge" element={<Navigate to={`/studio/functions/badge${search}`} replace />} />
      <Route path="/functions/*" element={<Navigate to={`/studio/functions${search}`} replace />} />
      <Route path="/map-painter" element={<Navigate to={`/studio/painter${search}`} replace />} />
      <Route path="/map-painter/*" element={<Navigate to={`/studio/painter${search}`} replace />} />
      <Route path="/mapplus/workbench" element={<Navigate to="/studio/mapplus/migrate" replace />} />
      <Route path="/mapplus/copy" element={<Navigate to={`/studio/mapplus/copy${search}`} replace />} />
      <Route path="/mapplus/descriptions" element={<Navigate to={`/studio/mapplus/descriptions${search}`} replace />} />
      <Route path="/mapplus/migrate" element={<Navigate to={`/studio/mapplus/migrate${search}`} replace />} />
      <Route path="/mapplus/paint" element={<Navigate to={`/studio/mapplus/paint${search}`} replace />} />
      <Route path="/mapplus/water" element={<Navigate to={`/studio/mapplus/water${search}`} replace />} />
      <Route path="/mapplus/text" element={<Navigate to="/studio/mapplus/migrate?tab=text" replace />} />
      <Route path="/mapplus/wonders" element={<Navigate to={MAPPLUS_WONDERS_ENABLED ? '/studio/mapplus/migrate?tab=wonders' : '/studio/mapplus/migrate'} replace />} />
      <Route path="/mapplus/parcels" element={<Navigate to="/studio/mapplus/paint" replace />} />
      <Route path="/mapplus/place" element={<Navigate to="/studio/mapplus/migrate?tab=places" replace />} />
    </Routes>
  )
}
