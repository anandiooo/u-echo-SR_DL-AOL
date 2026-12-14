import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ButtonLink } from './components/Button';
import { Footer } from './components/Footer';
import { Nav } from './components/Nav';
import { glideToCenter } from './lib/motion';
import About from './pages/About';
import Components from './pages/Components';
import Home from './pages/Home';
import Tokens from './pages/Tokens';
import Transcribe from './pages/Transcribe';

function ScrollOnNavigate() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) glideToCenter(target);
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, key]);
  return null;
}

function NotFound() {
  return (
    <main className="flex flex-col items-center gap-24 text-center">
      <h1 className="type-heading-1">There’s nothing here.</h1>
      <ButtonLink to="/" label="Go home" variant="strong" />
    </main>
  );
}

export default function App() {
  return (
    <div className="relative overflow-x-clip px-24 tablet:px-48">
      <ScrollOnNavigate />
      <div className="mx-auto flex max-w-content flex-col gap-48 pb-96 tablet:gap-96">
        <Nav />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/transcribe" element={<Transcribe />} />
          <Route path="/about" element={<About />} />
          <Route path="/tokens" element={<Tokens />} />
          <Route path="/components" element={<Components />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Footer />
      </div>
    </div>
  );
}
