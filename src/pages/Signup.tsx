import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo-nova-era-3d.png';
import { z } from 'zod';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const emailSchema = z.string().email('Email inválido');
const passwordSchema = z
  .string()
  .min(6, 'Mínimo 6 caracteres')
  .regex(/[A-Z]/, 'Precisa de 1 letra maiúscula')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Precisa de 1 caractere especial');
const nameSchema = z.string().min(2, 'Nome deve ter pelo menos 2 caracteres');
const usernameSchema = z.string().min(3, 'Usuário deve ter pelo menos 3 caracteres').regex(/^[a-zA-Z0-9_]+$/, 'Apenas letras, números e _');
const whatsappSchema = z.string().min(10, 'WhatsApp inválido').regex(/^[\d\s()-]+$/, 'Formato inválido');

type FormErrors = {
  fullName?: string;
  username?: string;
  email?: string;
  whatsapp?: string;
  password?: string;
  confirmPassword?: string;
};

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('signup');

  const { signUp, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user) navigate('/dashboard');
  }, [user, navigate]);

  const validateForm = () => {
    const newErrors: FormErrors = {};

    const nameResult = nameSchema.safeParse(fullName);
    if (!nameResult.success) newErrors.fullName = nameResult.error.errors[0].message;

    const usernameResult = usernameSchema.safeParse(username);
    if (!usernameResult.success) newErrors.username = usernameResult.error.errors[0].message;

    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) newErrors.email = emailResult.error.errors[0].message;

    const whatsappResult = whatsappSchema.safeParse(whatsapp);
    if (!whatsappResult.success) newErrors.whatsapp = whatsappResult.error.errors[0].message;

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) newErrors.password = passwordResult.error.errors[0].message;

    if (password !== confirmPassword) newErrors.confirmPassword = 'As senhas não coincidem';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setIsSubmitting(true);

    try {
      const { error } = await signUp(email, password, fullName, username, whatsapp);
      if (error) {
        if (error.message.includes('User already registered')) {
          toast({ title: 'Erro ao cadastrar', description: 'Este email já está cadastrado.', variant: 'destructive' });
        } else {
          toast({ title: 'Erro ao cadastrar', description: error.message, variant: 'destructive' });
        }
      } else {
        toast({ title: 'Conta criada!', description: 'Verifique seu email para confirmar.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatWhatsapp = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center auth-bg p-4 sm:p-6">
      <div className="auth-spotlight" />
      <div className="auth-ambient" />
      <div className="auth-noise" />

      <div className="w-full max-w-[440px] relative z-10">
        {/* Logo */}
        <div className="ne-logo-wrap animate-auth-logo">
          <div className="ne-logo-glow" />
          <img src={logo} alt="Nova Era" className="ne-logo" />
        </div>

        {/* Card */}
        <div className="auth-card-minimal rounded-2xl p-7 sm:p-9 animate-auth-card">
          {/* Tabs */}
          <div
            className="flex rounded-xl overflow-hidden mb-6 animate-auth-field opacity-0"
            style={{
              animationDelay: '0.2s',
              border: '1px solid hsl(var(--border))',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/')}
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

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
          {/* Full Name */}
            <div className="animate-auth-field opacity-0" style={{ animationDelay: '0.25s' }}>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Nome Completo
              </label>
              <input
                type="text"
                placeholder="Seu nome completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={cn('w-full auth-input-minimal !pl-4', errors.fullName && 'border-destructive/40')}
              />
              {errors.fullName && <p className="text-xs text-destructive mt-1">{errors.fullName}</p>}
            </div>

            {/* Username */}
            <div className="animate-auth-field opacity-0" style={{ animationDelay: '0.3s' }}>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Usuário
              </label>
              <input
                type="text"
                placeholder="Escolha um login único"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className={cn('w-full auth-input-minimal !pl-4', errors.username && 'border-destructive/40')}
              />
              {errors.username && <p className="text-xs text-destructive mt-1">{errors.username}</p>}
            </div>

            {/* Email + WhatsApp side by side */}
            <div className="grid grid-cols-2 gap-3 animate-auth-field opacity-0" style={{ animationDelay: '0.35s' }}>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                  E-mail
                </label>
                <input
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4', errors.email && 'border-destructive/40')}
                />
                {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  placeholder="(00) 00000-0000"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatWhatsapp(e.target.value))}
                  className={cn('w-full auth-input-minimal !pl-4', errors.whatsapp && 'border-destructive/40')}
                />
                {errors.whatsapp && <p className="text-xs text-destructive mt-1">{errors.whatsapp}</p>}
              </div>
            </div>

            {/* Password */}
            <div className="animate-auth-field opacity-0" style={{ animationDelay: '0.4s' }}>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Senha de Acesso
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Crie uma senha forte"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4 pr-11', errors.password && 'border-destructive/40')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Use no mínimo 6 caracteres, com 1 letra maiúscula e 1 caractere especial (!@#$).
              </p>
              {errors.password && <p className="text-xs text-destructive mt-1">{errors.password}</p>}
            </div>

            {/* Confirm Password */}
            <div className="animate-auth-field opacity-0" style={{ animationDelay: '0.45s' }}>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Confirme a Senha
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Repita sua senha"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={cn('w-full auth-input-minimal !pl-4 pr-11', errors.confirmPassword && 'border-destructive/40')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirmPassword && <p className="text-xs text-destructive mt-1">{errors.confirmPassword}</p>}
            </div>

            {/* Submit */}
            <div className="pt-2 animate-auth-field opacity-0" style={{ animationDelay: '0.5s' }}>
              <button type="submit" className="w-full auth-btn-minimal" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Criando conta...' : 'Criar Minha Conta'}</span>
              </button>
            </div>
          </form>

          {/* Link to login */}
          <div className="mt-5 text-center animate-auth-field opacity-0" style={{ animationDelay: '0.55s' }}>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Já tem conta?{' '}
              <span className="font-bold underline">Entrar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
