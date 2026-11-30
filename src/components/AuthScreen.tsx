import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Box, ShieldCheck, Terminal, Cpu, ArrowRight, AlertCircle } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { upsertUserProfile } from '../services/botService';

interface AuthScreenProps {
  onSuccess?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [handle, setHandle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      await upsertUserProfile(mode === 'register' ? handle : undefined);
      onSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('Cerraste la ventana de Google antes de completar el acceso.');
      } else {
        setError(`No se pudo autenticar con Google: ${msg}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 grid lg:grid-cols-12">
      {/* Left showcase column */}
      <div className="lg:col-span-7 relative flex flex-col justify-between p-8 lg:p-14 border-b lg:border-b-0 lg:border-r border-slate-800/80 overflow-hidden">
        <div className="absolute inset-0 z-0">
          {!imgFailed ? (
            <img
              src="/src/assets/images/login_backdrop_voxel_1796078555128.jpg"
              alt="Monolitos cúbicos oscuros de VoxelOps"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover opacity-45"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#0B0F17] to-emerald-950/30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/75 to-[#0B0F17]/60" />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Box className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">VoxelOps</span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6 my-12 lg:my-0">
          <p className="text-xs font-medium tracking-wide text-emerald-400">
            Centro de Operaciones Minecraft Java y Bedrock
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Bots 24/7 con auto-login, consola a color e IA controlada.
          </h1>
          <p className="text-base text-slate-300 leading-relaxed max-w-lg">
            Despliega bots Cracked o Premium en segundos, automatiza /register y /login,
            toma el control manual sin interfaz visual o deja que Gemini responda a jugadores bajo
            tus reglas de comandos.
          </p>

          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/90">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Auto /register y /login</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Registra la cuenta en el primer ingreso y usa /login en cada reconexión.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Consola RGB Minecraft</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Códigos § y &amp; sincronizados en tiempo real entre el juego y tu panel.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>IA con Firewall</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Cooldown mínimo configurable, modelos propios y bloqueo estricto de comandos.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          Java Edition · Bedrock Edition · Soporte Cracked &amp; Premium
        </div>
      </div>

      {/* Right auth column */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6 bg-[#111827] border border-slate-800 rounded-xl p-7 sm:p-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta de operador'}
            </h2>
            <p className="text-sm text-slate-400">
              {mode === 'login'
                ? 'Accede con Google para gestionar tus bots 24/7 guardados.'
                : 'Regístrate con Google para guardar tus servidores, contraseñas y modelos.'}
            </p>
          </div>

          {/* Segmented mode switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Registrarse
            </button>
          </div>

          {mode === 'register' && (
            <div className="space-y-2">
              <label
                htmlFor="operator-handle"
                className="block text-sm font-medium text-slate-200"
              >
                Alias de Minecraft (opcional)
              </label>
              <input
                id="operator-handle"
                type="text"
                maxLength={32}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="Ej. SteveAdmin"
                className="w-full px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              <p className="text-xs text-slate-400">
                Tu perfil se vinculará de forma segura a tu cuenta de Google.
              </p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleAuth}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {loading
                ? 'Conectando con Google...'
                : mode === 'login'
                  ? 'Iniciar sesión con Google'
                  : 'Registrarse con Google'}
            </span>
            {!loading && <ArrowRight className="w-4 h-4 ml-auto text-slate-500" />}
          </button>

          <p className="text-xs text-center text-slate-500 leading-relaxed">
            Cada usuario tiene su propio espacio aislado en la nube para sus bots y registros de
            consola.
          </p>
        </div>
      </div>
    </div>
  );
};
