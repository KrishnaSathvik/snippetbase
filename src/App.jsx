import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import { SearchProvider } from './components/SearchDialog';
import { UserDataProvider } from './state/UserData';
import Home from './pages/Home';
import SnippetsIndex from './pages/SnippetsIndex';
import SnippetPage from './pages/SnippetPage';
import CheatSheetsIndex from './pages/CheatSheetsIndex';
import CheatSheetPage from './pages/CheatSheetPage';
import Library from './pages/Library';
import LegacyRedirect from './pages/LegacyRedirect';
import NotFound from './pages/NotFound';
import About from './pages/About';

// Pages are imported eagerly (not lazy) so the pre-rendered HTML and the first
// client render are identical; the page code is small next to the content.
export default function App() {
  return (
    <UserDataProvider>
      <SearchProvider>
        <Layout>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/snippets" element={<SnippetsIndex />} />
              <Route path="/snippets/:language" element={<SnippetsIndex />} />
              <Route path="/snippets/:language/:slug" element={<SnippetPage />} />
              <Route path="/cheat-sheets" element={<CheatSheetsIndex />} />
              <Route path="/cheat-sheets/:slug" element={<CheatSheetPage />} />
              <Route path="/library" element={<Library />} />
              <Route path="/about" element={<About />} />
              <Route path="/snippet/:id" element={<LegacyRedirect />} />
              <Route path="/cheat-sheet/:id" element={<LegacyRedirect />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </ErrorBoundary>
        </Layout>
        <Toaster
          position="bottom-center"
          toastOptions={{
            duration: 1800,
            className: '!bg-surface !text-fg !border !border-line !shadow-lg !text-sm !rounded-lg',
            success: { iconTheme: { primary: 'rgb(var(--accent))', secondary: 'rgb(var(--surface))' } },
          }}
        />
      </SearchProvider>
    </UserDataProvider>
  );
}
