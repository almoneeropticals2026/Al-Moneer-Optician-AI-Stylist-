import { useState } from 'react';
import { supabase } from '../supabaseClient';
import { Loader2, Eye, EyeOff, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment variables.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const trimmedEmail = email.trim();
      // Create a timeout promise that rejects after 15 seconds
      const timeoutMs = 15000;
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error(`Request timed out after ${timeoutMs / 1000} seconds. Your Supabase database might be waking up from sleep, or there is a network issue.`)), timeoutMs);
      });

      if (isSignUp) {
        if (password !== confirmPassword) {
          setError('كلمتا المرور غير متطابقتين (Passwords do not match)');
          setLoading(false);
          return;
        }

        const authPromise = supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName,
            },
          },
        });
        
        const { data, error } = await Promise.race([authPromise, timeoutPromise]) as any;
        
        if (error) throw error;

        if (data?.user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert({
              id: data.user.id,
              full_name: fullName,
              whatsapp_number: whatsappNumber || null,
            });
            
          if (profileError) {
            console.error('Error saving profile:', profileError);
          }
        }
        
        // Fire and forget the welcome email so it doesn't block the UI
        // sendWelcomeEmail(email).catch(console.error);
        
        setMessage('تم إنشاء الحساب بنجاح! يرجى التأكد من حفظ بريدك الإلكتروني وكلمة المرور في مكان آمن. كإجراء أمني، لا يمكن استرجاع أو عرض أو تغيير كلمة المرور لاحقاً.\n\nSuccess! Please store your email and password in a safe place. As a security measure, passwords cannot be retrieved, viewed, or changed later.');
      } else {
        const authPromise = supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        
        const { data, error } = await Promise.race([authPromise, timeoutPromise]) as any;
        
        if (error) throw error;
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      let errorMessage = err.message || 'An error occurred during authentication.';
      
      if (errorMessage.includes('Invalid login credentials')) {
        errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التأكد من البيانات أو إنشاء حساب جديد.\n\nInvalid email or password. Please check your credentials or create a new account.';
      } else if (errorMessage.toLowerCase().includes('rate limit')) {
        errorMessage = 'Too many requests! Please wait about 60 seconds before trying again.';
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans" dir="rtl">
      {/* Form Section */}
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <div className="text-center lg:text-right">
            <img 
              src="https://i.imgur.com/zpJPuWC.png" 
              alt="Al Moneer Opticals" 
              className="h-[216px] w-auto object-contain mb-8 drop-shadow-sm mx-auto lg:mx-0" 
              referrerPolicy="no-referrer" 
            />
            <h2 className="mt-2 text-5xl font-bold text-slate-900 leading-tight">
              مرحباً بك في المنير
            </h2>
            <p className="mt-4 text-slate-500 text-xl">استشارات النظارات المدعومة بالذكاء الاصطناعي</p>
          </div>

          <div className="mt-10">
            <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/50 border border-slate-100 rounded-3xl sm:px-10">
              
              {message ? (
                <div className="space-y-6 animate-in fade-in duration-500">
                  <div className="text-base text-emerald-800 bg-emerald-50 p-6 rounded-2xl border border-emerald-200 flex flex-col items-center text-center gap-4 whitespace-pre-wrap shadow-sm">
                    <CheckCircle2 className="w-16 h-16 text-emerald-500" />
                    <span className="font-bold text-lg leading-relaxed">{message}</span>
                  </div>
                  <button
                    onClick={() => {
                      setIsSignUp(false);
                      setMessage(null);
                      setPassword('');
                    }}
                    className="w-full flex justify-center py-4 px-4 border border-transparent rounded-2xl shadow-md text-xl font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 transition-all transform hover:-translate-y-0.5"
                  >
                    العودة لتسجيل الدخول
                  </button>
                </div>
              ) : (
                <>
                  <form action="#" className="space-y-6" onSubmit={handleAuth}>
                    {isSignUp && (
                      <div>
                        <label className="block text-lg font-bold text-slate-700 mb-2 mr-1">الاسم الكامل (Full Name)</label>
                        <input
                          id="fullName"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          placeholder="John Doe"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="appearance-none block w-full px-4 py-3.5 border border-slate-200 rounded-2xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base transition-all bg-slate-50 focus:bg-white"
                          dir="ltr"
                        />
                      </div>
                    )}

                    {isSignUp && (
                      <div>
                        <label className="block text-lg font-bold text-slate-700 mb-2 mr-1">رقم الواتساب (WhatsApp Number) - اختياري</label>
                        <input
                          id="whatsappNumber"
                          name="whatsappNumber"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+1234567890"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          className="appearance-none block w-full px-4 py-3.5 border border-slate-200 rounded-2xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base transition-all bg-slate-50 focus:bg-white"
                          dir="ltr"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-lg font-bold text-slate-700 mb-2 mr-1">البريد الإلكتروني</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="email@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="appearance-none block w-full px-4 py-3.5 border border-slate-200 rounded-2xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base transition-all bg-slate-50 focus:bg-white"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-lg font-bold text-slate-700 mb-2 mr-1">كلمة المرور</label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={isSignUp ? "new-password" : "current-password"}
                      placeholder="••••••••"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="appearance-none block w-full px-4 py-3.5 border border-slate-200 rounded-2xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base pr-12 transition-all bg-slate-50 focus:bg-white"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {isSignUp && (
                  <div>
                    <label className="block text-lg font-bold text-slate-700 mb-2 mr-1">تأكيد كلمة المرور (Confirm Password)</label>
                    <div className="relative">
                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="appearance-none block w-full px-4 py-3.5 border border-slate-200 rounded-2xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base pr-12 transition-all bg-slate-50 focus:bg-white"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="text-base text-red-600 bg-red-50 p-4 rounded-2xl border border-red-100 flex items-center gap-2">
                    {error}
                  </div>
                )}
                
                {isSignUp && (
                  <div className="text-sm text-amber-800 bg-amber-50 p-4 rounded-2xl border border-amber-200 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-1">
                      <span className="font-bold">تنبيه أمني (Security Notice):</span>
                      <span>يرجى حفظ بريدك الإلكتروني وكلمة المرور في مكان آمن. كإجراء أمني، لا يمكن استرجاع أو عرض أو تغيير كلمة المرور لاحقاً.</span>
                      <span className="text-xs opacity-80 mt-1 font-sans" dir="ltr">Please store your email and password in a safe place. As a security measure, passwords cannot be retrieved, viewed, or changed later.</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-4 items-center mt-6">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:flex-1 flex justify-center py-4 px-4 border border-transparent rounded-2xl shadow-md text-xl font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-all transform hover:-translate-y-0.5"
                  >
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : (isSignUp ? 'إنشاء حساب' : 'تسجيل الدخول')}
                  </button>
                </div>
              </form>

              <div className="mt-8 text-center border-t border-slate-100 pt-6 flex flex-col gap-4">
                <button
                  onClick={() => {
                    setIsSignUp(!isSignUp);
                    setError(null);
                    setMessage(null);
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  className="text-lg font-bold text-slate-500 hover:text-indigo-600 transition-colors"
                >
                  {isSignUp ? 'لديك حساب بالفعل؟ تسجيل الدخول' : "ليس لديك حساب؟ إنشاء حساب جديد"}
                </button>
              </div>
            </>
          )}
            </div>
          </div>
        </div>
      </div>

      {/* Image Section */}
      <div className="hidden lg:block relative w-0 flex-1 bg-slate-900">
        <img
          className="absolute inset-0 h-full w-full object-cover"
          src="https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&q=80&w=1000"
          alt="Stylish person wearing glasses"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/20 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 p-12 text-white">
          <h3 className="text-4xl font-bold mb-4">رؤية واضحة، أناقة لا مثيل لها</h3>
          <p className="text-xl text-slate-200 opacity-90">اكتشف الإطار الذي يعبر عن شخصيتك باستخدام تقنية الذكاء الاصطناعي المتقدمة.</p>
        </div>
      </div>
    </div>
  );
}