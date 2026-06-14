import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { z } from 'zod';

const emailSchema = z.string().email('Email inválido');
const passwordSchema = z.string().min(6, 'Mínimo 6 caracteres');
const signupPasswordSchema = z
  .string()
  .min(6, 'Mínimo 6 caracteres')
  .regex(/[A-Z]/, 'Precisa de 1 letra maiúscula')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Precisa de 1 caractere especial');
const nameSchema = z.string().min(2, 'Nome deve ter pelo menos 2 caracteres');
const usernameSchema = z.string().min(3, 'Mínimo 3 caracteres').regex(/^[a-zA-Z0-9_]+$/, 'Apenas letras, números e _');
const whatsappSchema = z.string().min(10, 'WhatsApp inválido').regex(/^[\d\s()-]+$/, 'Formato inválido');

interface InlineLoginPanelProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'login' | 'signup';
}

export default function InlineLoginPanel({ isOpen, onClose, initialTab = 'login' }: InlineLoginPanelProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>(initialTab);
  
  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  
  // Signup state
  const [signupFullName, setSignupFullName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupWhatsapp, setSignupWhatsapp] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const panelRef = useRef<HTMLDivElement>(null);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (!target.closest('[data-login-trigger]') && !target.closest('[data-signup-trigger]')) {
          onClose();
        }
      }
    }
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setEmail(''); setPassword(''); setErrors({}); setAuthError(null); setShowPassword(false);
      setSignupFullName(''); setSignupUsername(''); setSignupEmail(''); setSignupWhatsapp('');
      setSignupPassword(''); setSignupConfirmPassword(''); setShowSignupPassword(false); setShowConfirmPassword(false);
    }
  }, [isOpen]);

  const formatWhatsapp = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const withTimeout = <T,>(promise: Promise<T>, ms = 15000): Promise<T> => {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('__timeout__')), ms)
      ),
    ]);
  };

  // === LOGIN ===
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const newErrors: Record<string, string> = {};
    if (!emailSchema.safeParse(email).success) newErrors.email = 'Email inválido';
    if (!passwordSchema.safeParse(password).success) newErrors.password = 'Mínimo 6 caracteres';
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const { error } = await withTimeout(signIn(email, password));
      if (error) {
        setAuthError(error.message.includes('Invalid login credentials') ? 'Email ou senha incorretos.' : error.message);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      if (err instanceof Error && err.message === '__timeout__') {
        setAuthError('O servidor está demorando para responder. Tente novamente em alguns instantes.');
      } else {
        setAuthError('Erro inesperado ao entrar. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // === SIGNUP ===
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const newErrors: Record<string, string> = {};

    if (!nameSchema.safeParse(signupFullName).success) newErrors.fullName = 'Nome deve ter pelo menos 2 caracteres';
    if (!usernameSchema.safeParse(signupUsername).success) newErrors.username = 'Mínimo 3 caracteres (letras, números, _)';
    if (!emailSchema.safeParse(signupEmail).success) newErrors.signupEmail = 'Email inválido';
    if (!whatsappSchema.safeParse(signupWhatsapp).success) newErrors.whatsapp = 'WhatsApp inválido';
    const pwResult = signupPasswordSchema.safeParse(signupPassword);
    if (!pwResult.success) newErrors.signupPassword = pwResult.error.errors[0].message;
    if (signupPassword !== signupConfirmPassword) newErrors.confirmPassword = 'As senhas não coincidem';

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const { error } = await withTimeout(
        signUp(signupEmail, signupPassword, signupFullName, signupUsername, signupWhatsapp)
      );
      if (error) {
        if (error.message.includes('User already registered')) {
          setAuthError('Este email já está cadastrado.');
        } else {
          setAuthError(error.message);
        }
      } else {
        setAuthError(null);
        // Show success - switch to login
        setActiveTab('login');
        setEmail(signupEmail);
        setSignupFullName(''); setSignupUsername(''); setSignupEmail(''); setSignupWhatsapp('');
        setSignupPassword(''); setSignupConfirmPassword('');
      }
    } catch (err) {
      if (err instanceof Error && err.message === '__timeout__') {
        setAuthError('O servidor está demorando para responder. Tente novamente em alguns instantes.');
      } else {
        setAuthError('Erro inesperado ao criar conta. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <div
      ref={panelRef}
      className={cn(
        "w-full overflow-hidden transition-all duration-300 ease-out",
        isOpen ? "max-h-[800px] opacity-100 mt-4" : "max-h-0 opacity-0 mt-0"
      )}
    >
      <div className={cn(
        "auth-card-minimal rounded-xl p-5 sm:p-6 transition-all duration-300",
        isOpen ? "translate-y-0" : "-translate-y-4"
      )}>
        {/* Tabs */}
        <div
          className="flex rounded-xl overflow-hidden mb-5"
          style={{ border: '1px solid hsl(var(--border))' }}
        >
          <button
            type="button"
            onClick={() => { setActiveTab('login'); setErrors({}); setAuthError(null); }}
            className={cn(
              'flex-1 py-2.5 text-sm font-medium transition-all',
              activeTab === 'login'
                ? 'bg-primary text-primary-foreground'
                : 'bg-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('signup'); setErrors({}); setAuthError(null); }}
            className={cn(
              'flex-1 py-2.5 text-sm font-medium transition-all',
              activeTab === 'signup'
                ? 'bg-primary text-primary-foreground'
                : 'bg-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Cadastrar
          </button>
        </div>

        {/* Error */}
        {authError && (
          <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-4 w-4 text-destructive shrink-0" />
            <p className="text-sm text-destructive">{authError}</p>
          </div>
        )}

        {/* LOGIN FORM */}
        {activeTab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <div className="relative">
                <div className={cn("absolute left-3.5 top-1/2 -translate-y-1/2 auth-icon-minimal transition-colors duration-200", focusedField === 'email' && "auth-icon-active")}>
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email" placeholder="seu@email.com" value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField('email')} onBlur={() => setFocusedField(null)}
                  className={cn("w-full auth-input-minimal", errors.email && "border-destructive/40")}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive mt-1 pl-1">{errors.email}</p>}
            </div>

            <div>
              <div className="relative">
                <div className={cn("absolute left-3.5 top-1/2 -translate-y-1/2 auth-icon-minimal transition-colors duration-200", focusedField === 'password' && "auth-icon-active")}>
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"} placeholder="••••••••" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField('password')} onBlur={() => setFocusedField(null)}
                  className={cn("w-full auth-input-minimal pr-11", errors.password && "border-destructive/40")}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md auth-toggle-minimal">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive mt-1 pl-1">{errors.password}</p>}
            </div>

            <div className="pt-1">
              <button type="submit" className="w-full auth-btn-minimal" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Entrando...' : 'Entrar'}</span>
              </button>
            </div>
          </form>
        )}

        {/* SIGNUP FORM */}
        {activeTab === 'signup' && (
          <form onSubmit={handleSignup} className="space-y-3">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Nome Completo</label>
              <input
                type="text" placeholder="Seu nome completo" value={signupFullName}
                onChange={(e) => setSignupFullName(e.target.value)}
                className={cn('w-full auth-input-minimal !pl-4', errors.fullName && 'border-destructive/40')}
              />
              {errors.fullName && <p className="text-xs text-destructive mt-1">{errors.fullName}</p>}
            </div>

            {/* Username */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Usuário</label>
              <input
                type="text" placeholder="Escolha um login único" value={signupUsername}
                onChange={(e) => setSignupUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className={cn('w-full auth-input-minimal !pl-4', errors.username && 'border-destructive/40')}
              />
              {errors.username && <p className="text-xs text-destructive mt-1">{errors.username}</p>}
            </div>

            {/* Email + WhatsApp */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">E-mail</label>
                <input
                  type="email" placeholder="seu@email.com" value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4 text-sm', errors.signupEmail && 'border-destructive/40')}
                />
                {errors.signupEmail && <p className="text-xs text-destructive mt-1">{errors.signupEmail}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">WhatsApp</label>
                <input
                  type="tel" placeholder="(00) 00000-0000" value={signupWhatsapp}
                  onChange={(e) => setSignupWhatsapp(formatWhatsapp(e.target.value))}
                  className={cn('w-full auth-input-minimal !pl-4 text-sm', errors.whatsapp && 'border-destructive/40')}
                />
                {errors.whatsapp && <p className="text-xs text-destructive mt-1">{errors.whatsapp}</p>}
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Senha de Acesso</label>
              <div className="relative">
                <input
                  type={showSignupPassword ? 'text' : 'password'} placeholder="Crie uma senha forte" value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4 pr-11', errors.signupPassword && 'border-destructive/40')}
                />
                <button type="button" onClick={() => setShowSignupPassword(!showSignupPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                  {showSignupPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">Mínimo 6 caracteres, 1 maiúscula e 1 especial (!@#$).</p>
              {errors.signupPassword && <p className="text-xs text-destructive mt-1">{errors.signupPassword}</p>}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Confirme a Senha</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'} placeholder="Repita sua senha" value={signupConfirmPassword}
                  onChange={(e) => setSignupConfirmPassword(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4 pr-11', errors.confirmPassword && 'border-destructive/40')}
                />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirmPassword && <p className="text-xs text-destructive mt-1">{errors.confirmPassword}</p>}
            </div>

            <div className="pt-1">
              <button type="submit" className="w-full auth-btn-minimal" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Criando conta...' : 'Criar Minha Conta'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Footer links */}
        {activeTab === 'login' && (
          <div className="mt-3 text-center">
            <button type="button" onClick={() => navigate('/esqueci-senha')}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors hover:underline">
              Esqueceu sua senha?
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
