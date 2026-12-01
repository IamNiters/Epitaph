import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AdminPage } from './pages/AdminPage'
import { AppPreviewPage } from './pages/AppPreviewPage'
import { LandingPage } from './pages/LandingPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { WorkspacePage } from './pages/WorkspacePage'

const GraphLabsPage = lazy(() => import('./pages/graphlabs/GraphLabsPage').then(({ GraphLabsPage }) => ({ default: GraphLabsPage })))
const GraphLabsStudio = lazy(() => import('./pages/graphlabs/GraphLabsStudio').then(({ GraphLabsStudio }) => ({ default: GraphLabsStudio })))
const LayerStudio = lazy(() => import('./pages/layer-studio/LayerStudio').then(({ LayerStudio }) => ({ default: LayerStudio })))
const HubPage = lazy(() => import('./pages/HubPage').then(({ HubPage }) => ({ default: HubPage })))
const AulaApp = lazy(() => import('./pages/aula/AulaApp').then(({ AulaApp }) => ({ default: AulaApp })))
const DesignSystem = lazy(() => import('./design-system'))

function AulaEntry() {
  const { user, loading } = useAuth()
  if (loading) return <p role="status">Vérification de la session…</p>
  if (user) return <Navigate to="/apps/aula/espace" replace />

  return (
    <AppPreviewPage
      appName="Aula"
      category="07 / Éducation & Pédagogie collaborative"
      headline="Apprendre autrement."
      description="Organisez vos enseignements, accompagnez vos étudiants et transformez chaque projet en une expérience d'apprentissage collaborative."
      accent="#F5E5AD"
      capabilities={['Gestion des classes', 'Parcours pédagogiques', 'Projets & évaluations']}
      launch={{ to: '/apps/aula/espace', label: 'Ouvrir mon espace Aula' }}
    />
  )
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/espace" element={<Suspense fallback={<p role="status">Chargement de votre espace…</p>}><HubPage /></Suspense>} />
          <Route path="/espace/parametres" element={<Suspense fallback={<p role="status">Chargement de vos paramètres…</p>}><HubPage view="settings" /></Suspense>} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/app" element={<WorkspacePage initialView="atelier" />} />
          <Route path="/app/atelier" element={<WorkspacePage initialView="atelier" />} />
          <Route path="/app/gallery" element={<WorkspacePage initialView="gallery" />} />
          <Route path="/app/documents" element={<WorkspacePage initialView="documents" />} />
          <Route path="/app/design" element={<WorkspacePage initialView="design" />} />
          <Route path="/apps/graphlabs" element={<Suspense fallback={<p role="status">Chargement de GraphLabs…</p>}><GraphLabsPage /></Suspense>} />
          <Route path="/apps/graphlabs/studio" element={<Suspense fallback={<p role="status">Chargement du studio GraphLabs…</p>}><GraphLabsStudio /></Suspense>} />
          <Route path="/apps/layer/studio" element={<Suspense fallback={<p role="status">Chargement de l’éditeur Layer…</p>}><LayerStudio /></Suspense>} />
          <Route path="/apps/layer" element={<Suspense fallback={<p role="status">Chargement de l’éditeur Layer…</p>}><LayerStudio /></Suspense>} />
          <Route
            path="/apps/forma"
            element={
              <AppPreviewPage
                appName="Forma"
                category="03 / Design, Slides & Tableau blanc"
                headline="Donnez forme à vos idées."
                description="Concevez des interfaces, créez des présentations, esquissez vos idées sur tableau blanc et prototypez en temps réel dans un espace de design partagé."
                accent="#B2DBF5"
                capabilities={[
                  'Design & Prototypes',
                  'Présentations & Slides',
                  'Tableau blanc & Idéation',
                ]}
              />
            }
          />
          <Route
            path="/apps/motion"
            element={
              <AppPreviewPage
                appName="Motion"
                category="04 / Montage vidéo & Réseaux sociaux"
                headline="Donnez du rythme à vos créations."
                description="Montez vos vidéos, créez des Reels et donnez vie à vos histoires depuis un studio de montage en ligne."
                accent="#F5B7C7"
                capabilities={[
                  'Montage multipiste',
                  'Reels & formats sociaux',
                  'Montage assisté par IA',
                ]}
              />
            }
          />
          <Route
            path="/apps/campaign"
            element={
              <AppPreviewPage
                appName="Campaign"
                category="05 / Campagnes visuelles & Publicité"
                headline="Une idée. Tous vos formats."
                description="Imaginez, concevez et déployez des campagnes visuelles cohérentes sur tous vos supports de communication."
                accent="#F5D99A"
                capabilities={[
                  'Direction créative',
                  'Déclinaisons multiformats',
                  'Campagnes assistées par IA',
                ]}
              />
            }
          />
          <Route
            path="/apps/orbit"
            element={
              <AppPreviewPage
                appName="Orbit"
                category="06 / Projets, Documentation & Systèmes"
                headline="Structurez vos idées. Donnez-leur vie."
                description="Organisez vos projets, centralisez vos connaissances et modélisez vos systèmes dans un espace de travail collaboratif."
                accent="#B9DFC5"
                capabilities={[
                  'Gestion de projets',
                  'Documentation collaborative',
                  'Modélisation visuelle',
                ]}
              />
            }
          />
          <Route path="/apps/aula/espace/*" element={<Suspense fallback={<p role="status">Chargement d’Aula…</p>}><AulaApp /></Suspense>} />
          <Route path="/apps/aula" element={<AulaEntry />} />
          <Route
            path="/apps/collective"
            element={
              <AppPreviewPage
                appName="Collective"
                category="08 / Communication, Collaboration & Communautés"
                headline="Créez mieux, ensemble."
                description="Connectez vos équipes, partagez vos idées et collaborez dans des espaces de travail conçus pour faire avancer vos projets."
                accent="#D8C5F5"
                capabilities={[
                  "Communication d'équipe",
                  'Espaces collaboratifs',
                  'Communautés & réseau',
                ]}
              />
            }
          />
          <Route path="/design-system" element={<Suspense fallback={<p role="status">Chargement du système de design…</p>}><DesignSystem /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

