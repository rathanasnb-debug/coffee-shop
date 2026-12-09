import { useApp } from './context/AppContext.jsx';
import AuthPage from './views/AuthPage.jsx';
import CustomerApp from './views/customer/CustomerApp.jsx';
import PublicStorefront from './views/customer/PublicStorefront.jsx';
import BaristaApp from './views/BaristaApp.jsx';
import AdminApp from './views/admin/AdminApp.jsx';

export default function App() {
  const { booting, bootError, user } = useApp();

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3 bg-white rounded-3xl border border-espresso-200 p-8">
          <div className="text-4xl">☕</div>
          <h1 className="font-serif text-xl font-bold">Coffee Shop server is offline</h1>
          <p className="text-sm text-espresso-600">
            Start the backend with <code className="bg-espresso-100 px-1.5 py-0.5 rounded">npm run dev</code> in the{' '}
            <code className="bg-espresso-100 px-1.5 py-0.5 rounded">backend</code> folder, then reload this page.
          </p>
        </div>
      </div>
    );
  }
  if (booting) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-espresso-500">Loading Coffee Shop…</div>;
  }
  if (window.location.pathname === '/shop') return <PublicStorefront />;
  if (!user) return <AuthPage />;
  // key: remount the whole portal when a different account signs in.
  if (user.role === 'barista') return <BaristaApp key={user.id} />;
  if (user.role === 'admin') return <AdminApp key={user.id} />;
  return <CustomerApp key={user.id} />;
}
