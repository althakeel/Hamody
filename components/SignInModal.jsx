import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Eye, EyeOff, KeyRound, Mail, MessageCircle, Check, Loader2, ChevronDown } from 'lucide-react';
import { auth, ensureLocalAuthPersistence } from '../lib/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  updateProfile,
  sendEmailVerification,
} from 'firebase/auth';
import { pushGtmEvent } from '@/lib/pushGtmEcommerceEvent';
import { GTM_EVENTS, gtmDedupeKey } from '@/lib/gtmEvents';
import { signInWithGooglePopup, signInWithFacebookPopup, getAuthErrorMessage as getSharedAuthErrorMessage } from '@/lib/firebaseAuthActions';
import Image from 'next/image';
import Link from 'next/link';
import GoogleIcon from '../assets/google.png';
import axios from 'axios';
import { countryCodes, UAE_PHONE_CODE } from '../assets/countryCodes';
import {
  clampPhoneInput,
  getPhoneInputError,
  getPhoneInputHint,
  getPhonePlaceholder,
  isValidPhoneNumber,
} from '@/lib/phoneValidation';
import { linkGuestOrdersForCurrentUser } from '@/lib/linkGuestOrdersClient';
import { validatePasswordStrength } from '@/lib/passwordPolicy';
import OtpInput from '@/components/OtpInput';
import {
  fetchCaptchaChallenge,
  runPreLogin,
  reportLoginResult,
  requestPasswordReset,
  confirmPasswordReset,
  requestWhatsAppOtp,
  verifyWhatsAppOtp,
  requestEmailOtp,
  verifyEmailOtp,
  setMfaVerified,
} from '@/lib/authClient';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

function looksLikePhoneNumber(value = '') {
  const text = String(value || '').trim();
  if (!text || text.includes('@')) return false;
  return /^\+?[\d\s()-]{7,}$/.test(text);
}

function isValidEmailAddress(value = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function formatPhoneDisplay(digits = '') {
  const raw = String(digits || '').replace(/\D/g, '');
  if (raw.startsWith('0')) {
    if (raw.length <= 3) return raw;
    if (raw.length <= 6) return `${raw.slice(0, 3)} ${raw.slice(3)}`;
    return `${raw.slice(0, 3)} ${raw.slice(3, 6)} ${raw.slice(6)}`;
  }
  if (raw.length <= 2) return raw;
  if (raw.length <= 5) return `${raw.slice(0, 2)} ${raw.slice(2)}`;
  return `${raw.slice(0, 2)} ${raw.slice(2, 5)} ${raw.slice(5)}`;
}

function CountryCodePicker({ value, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const selected = countryCodes.find((country) => country.code === value) || countryCodes[0];

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const timer = window.setTimeout(() => {
      window.addEventListener('click', close);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('click', close);
    };
  }, [open]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        className="flex h-[42px] min-w-[7.25rem] items-center justify-between gap-1 rounded-lg border border-gray-300 bg-white px-2.5 text-sm font-medium text-gray-800 disabled:bg-gray-50"
      >
        <span>{selected.code}</span>
        <ChevronDown size={14} className={`shrink-0 text-gray-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="absolute left-0 z-50 mt-1 max-h-56 w-64 overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
          {countryCodes.map((country) => (
            <button
              key={country.code}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onChange(country.code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50 ${
                country.code === selected.code ? 'bg-gray-50 font-semibold text-gray-900' : 'text-gray-700'
              }`}
            >
              <span className="truncate pr-2">{country.label}</span>
              <span className="shrink-0 text-gray-500">{country.code}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function isMathCaptchaSolved(question, answer) {
  const match = String(question || '').match(/(\d+)\s*\+\s*(\d+)/);
  if (!match) return false;
  const expected = Number(match[1]) + Number(match[2]);
  const given = Number(String(answer || '').trim());
  return Number.isFinite(given) && given === expected;
}

function localizeCaptchaQuestion(question, isArabic) {
  const match = String(question || '').match(/What is (\d+) \+ (\d+)\?/i);
  if (isArabic && match) return `كم يساوي ${match[1]} + ${match[2]}؟`;
  return question;
}

function CaptchaField({ question, value, onChange, onRefresh, onReady, inputRef, isArabic = false }) {
  const solved = isMathCaptchaSolved(question, value);
  const attempted = String(value || '').trim() !== '';
  const localRef = useRef(null);

  const setInputRef = (node) => {
    localRef.current = node;
    if (typeof inputRef === 'function') inputRef(node);
    else if (inputRef) inputRef.current = node;
  };

  const focusAnswer = () => {
    const input = localRef.current;
    if (!input) return;
    input.focus();
    input.select();
  };

  useEffect(() => {
    onReady?.(solved);
  }, [solved, question, onReady]);

  return (
    <div
      className={`flex items-center gap-2 rounded-lg border bg-white px-3 py-2 transition ${
        solved ? 'border-emerald-500 bg-emerald-50' : attempted ? 'border-red-300' : 'border-gray-300'
      }`}
      onMouseDown={(event) => {
        if (event.target.closest('button, input')) return;
        event.preventDefault();
        focusAnswer();
      }}
    >
      <label htmlFor="signin-captcha-answer" className="shrink-0 cursor-text text-xs font-medium text-gray-600 whitespace-nowrap">
        {localizeCaptchaQuestion(question, isArabic)}
      </label>
      <input
        id="signin-captcha-answer"
        ref={setInputRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        name="captcha-answer"
        className={`min-w-[4.5rem] flex-1 bg-transparent text-sm outline-none ${
          solved ? 'text-emerald-800' : attempted ? 'text-red-600' : 'text-gray-900'
        }`}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, '').slice(0, 3))}
        onFocus={(event) => event.target.select()}
        placeholder={isArabic ? 'الإجابة' : 'Answer'}
      />
      {solved ? <Check size={16} className="shrink-0 text-emerald-600" strokeWidth={2.5} /> : null}
      {onRefresh ? (
        <button type="button" className="shrink-0 text-xs text-blue-600" onClick={onRefresh}>
          {isArabic ? 'تحديث' : 'Refresh'}
        </button>
      ) : null}
    </div>
  );
}

const SignInModal = ({ open, onClose, defaultMode = 'login', bonusMessage = '', variant = 'modal' }) => {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);
  const lang = isArabic ? 'ar' : 'en';
  const [isRegister, setIsRegister] = useState(false);
  const [view, setView] = useState('auth'); // auth | reset | mfa | otp
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [countryCode, setCountryCode] = useState('+971');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [fieldErrors, setFieldErrors] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [captcha, setCaptcha] = useState({ challengeId: '', question: '' });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaConfirmed, setCaptchaConfirmed] = useState(false);
  const captchaInputRef = useRef(null);
  const captchaRequestRef = useRef(0);
  const backdropPressedRef = useRef(false);
  const [authMethod, setAuthMethod] = useState('email'); // email | whatsapp | email_otp
  const [otpChannel, setOtpChannel] = useState('whatsapp'); // email | whatsapp
  const [whatsappStep, setWhatsappStep] = useState('phone'); // phone | otp
  const [whatsappOtp, setWhatsappOtp] = useState('');
  const [whatsappCooldown, setWhatsappCooldown] = useState(0);
  const [emailOtpStep, setEmailOtpStep] = useState('email'); // email | otp
  const [emailOtp, setEmailOtp] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [formNonce, setFormNonce] = useState(0);
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const [resetToken, setResetToken] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetChannel, setResetChannel] = useState('email'); // email | whatsapp
  const [resetStep, setResetStep] = useState('identify'); // identify | code
  const [resetCooldown, setResetCooldown] = useState(0);
  const [resetSentTo, setResetSentTo] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [pendingMfaToken, setPendingMfaToken] = useState('');
  const [modalSettings, setModalSettings] = useState({
    sideImage: '',
    sideImageLink: '',
    sideImageClickable: false,
    showCtaButton: false,
    ctaButtonText: 'Shop Now',
    ctaButtonLink: '/shop',
  });

  const localizePolicyMessage = (policy) => {
    if (!policy || policy.ok || !isArabic) return policy?.message || '';
    const map = {
      'At least 8 characters': '8 أحرف على الأقل',
      'At most 128 characters': '128 حرفًا كحد أقصى',
      'One uppercase letter': 'حرف كبير واحد',
      'One lowercase letter': 'حرف صغير واحد',
      'One number': 'رقم واحد',
      'One special character (!@#$%…)': 'رمز خاص واحد (!@#$%…)',
    };
    const parts = (policy.errors || []).map((item) => map[item] || item);
    return `يجب أن تتضمن كلمة المرور: ${parts.join('، ')}`;
  };

  const getAuthErrorMessage = (err, fallback = tx('Something went wrong. Please try again.', 'حدث خطأ. يرجى المحاولة مرة أخرى.'), context = {}) => {
    const message = getSharedAuthErrorMessage(err, fallback, context);
    if (!isArabic) return message;
    const map = {
      'Sign-in cancelled. Please try again.': 'تم إلغاء تسجيل الدخول. يرجى المحاولة مرة أخرى.',
      'Pop-up blocked. Allow pop-ups for this site, or use email sign-in.': 'تم حظر النافذة المنبثقة. اسمح بالنوافذ لهذا الموقع أو سجّل بالبريد.',
      'Google sign-in could not start. Refresh the page and try again.': 'تعذر بدء تسجيل الدخول عبر Google. حدّث الصفحة وحاول مرة أخرى.',
      'Social sign-in timed out. Allow pop-ups, finish the provider window, or use email sign-in.': 'انتهت مهلة تسجيل الدخول. اسمح بالنوافذ أو أكمل نافذة المزود أو سجّل بالبريد.',
      'Network error. Please check your connection.': 'خطأ في الشبكة. تحقق من اتصالك.',
      'No account found with this email or username.': 'لا يوجد حساب بهذا البريد أو اسم المستخدم.',
      'Invalid email/username or password.': 'البريد أو اسم المستخدم أو كلمة المرور غير صحيحة.',
      'Please enter a valid email address.': 'يرجى إدخال بريد إلكتروني صالح.',
      'This email is already registered. Please sign in.': 'هذا البريد مسجّل مسبقًا. يرجى تسجيل الدخول.',
      'Password is too weak. Use 8+ characters with upper, lower, number, and special character.': 'كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع حرف كبير وصغير ورقم ورمز خاص.',
      'This account has been disabled.': 'تم تعطيل هذا الحساب.',
      'Your session expired. Sign in again.': 'انتهت جلستك. سجّل الدخول مرة أخرى.',
      'Too many attempts. Please wait and try again.': 'محاولات كثيرة. انتظر ثم حاول مرة أخرى.',
      'Popup sign-in is not supported here. Please try another sign-in method.': 'تسجيل الدخول عبر النافذة غير مدعوم هنا. جرّب طريقة أخرى.',
      'An account already exists with the same email using a different sign-in method. Sign in with Google/email first.': 'يوجد حساب بنفس البريد بطريقة دخول مختلفة. سجّل أولًا عبر Google أو البريد.',
      'This social account is already linked to another user.': 'هذا الحساب الاجتماعي مرتبط بمستخدم آخر.',
      'Sign-in was interrupted. Please wait a moment and try again.': 'انقطع تسجيل الدخول. انتظر لحظة ثم حاول مرة أخرى.',
      'Google sign-in failed. Please try again.': 'فشل تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.',
      'Facebook sign-in failed. Please try again.': 'فشل تسجيل الدخول عبر Facebook. يرجى المحاولة مرة أخرى.',
      'Sign in failed. Please try again.': 'فشل تسجيل الدخول. يرجى المحاولة مرة أخرى.',
    };
    return map[message] || fallback;
  };

  React.useEffect(() => {
    axios.get('/api/store/signin-modal').then(res => {
      if (res.data) setModalSettings(prev => ({ ...prev, ...res.data }));
    }).catch(() => {});
  }, []);

  const resetAuthForm = useCallback(() => {
    setIsRegister(defaultMode === 'register');
    setView('auth');
    setName('');
    setEmail('');
    setOtpEmail('');
    setFormNonce((value) => value + 1);
    setPassword('');
    setConfirmPassword('');
    setPhoneNumber('');
    setError('');
    setInfo('');
    setFieldErrors({
      name: '',
      phone: '',
      email: '',
      password: '',
      confirmPassword: '',
    });
    setLoading(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setCaptchaAnswer('');
    setCaptchaConfirmed(false);
    setAuthMethod('email');
    setOtpChannel('whatsapp');
    setWhatsappStep('phone');
    setWhatsappOtp('');
    setWhatsappCooldown(0);
    setEmailOtpStep('email');
    setEmailOtp('');
    setEmailOtpCooldown(0);
    setResetOtp('');
    setResetToken('');
    setResetChannel('email');
    setResetStep('identify');
    setResetCooldown(0);
    setResetSentTo('');
    setMfaCode('');
    setPendingMfaToken('');
  }, [defaultMode]);

  const captchaReady = !captcha.question || captchaConfirmed;

  React.useEffect(() => {
    if (variant !== 'modal') return undefined;
    resetAuthForm();
    return undefined;
  }, [open, variant, resetAuthForm]);

  // Clear errors when switching between login and register
  React.useEffect(() => {
    setError('');
    setInfo('');
    setWhatsappOtp('');
    setWhatsappStep('phone');
    setFieldErrors({
      name: '',
      phone: '',
      email: '',
      password: '',
      confirmPassword: ''
    });
  }, [isRegister, authMethod]);

  const focusCaptchaAnswer = () => {
    const input = captchaInputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  };

  const loadCaptcha = useCallback(async () => {
    const requestId = captchaRequestRef.current + 1;
    captchaRequestRef.current = requestId;
    try {
      const data = await fetchCaptchaChallenge();
      if (requestId !== captchaRequestRef.current) return;
      setCaptcha({ challengeId: data.challengeId, question: data.question });
      setCaptchaAnswer('');
      setCaptchaConfirmed(false);
    } catch {
      if (requestId !== captchaRequestRef.current) return;
      setCaptcha({ challengeId: '', question: '' });
      setCaptchaConfirmed(false);
    }
  }, []);

  useEffect(() => {
    if (open || variant === 'page') {
      void loadCaptcha();
    }
  }, [open, variant, isRegister, view, authMethod, loadCaptcha]);

  useEffect(() => {
    if (whatsappCooldown <= 0) return undefined;
    const timer = setTimeout(() => setWhatsappCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [whatsappCooldown]);

  useEffect(() => {
    if (emailOtpCooldown <= 0) return undefined;
    const timer = setTimeout(() => setEmailOtpCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [emailOtpCooldown]);

  useEffect(() => {
    if (resetCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResetCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resetCooldown]);

  const openOtpLogin = (channel = 'whatsapp') => {
    setView('otp');
    setIsRegister(false);
    setOtpChannel(channel);
    setAuthMethod(channel === 'email' ? 'email_otp' : 'whatsapp');
    if (channel !== 'email') setCountryCode(UAE_PHONE_CODE);
    setError('');
    setInfo('');
    setWhatsappStep('phone');
    setWhatsappOtp('');
    setEmailOtpStep('email');
    setEmailOtp('');
    setOtpEmail(isValidEmailAddress(email) ? email : '');
    setFormNonce((value) => value + 1);
    void loadCaptcha();
  };

  const closeOtpLogin = () => {
    setView('auth');
    setAuthMethod('email');
    setError('');
    setInfo('');
    void loadCaptcha();
  };

  const switchOtpChannel = (channel) => {
    setOtpChannel(channel);
    setAuthMethod(channel === 'email' ? 'email_otp' : 'whatsapp');
    setError('');
    setInfo('');
    if (channel === 'email') {
      setWhatsappStep('phone');
      setWhatsappOtp('');
      setOtpEmail((current) => (isValidEmailAddress(current) ? current : ''));
      setFormNonce((value) => value + 1);
    } else {
      setCountryCode(UAE_PHONE_CODE);
      setEmailOtpStep('email');
      setEmailOtp('');
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('resetToken');
    const resetEmail = params.get('email');
    if (token) {
      setResetToken(token);
      setView('reset');
      setResetChannel('email');
      setResetStep('code');
      if (resetEmail) {
        setEmail(resetEmail);
        setResetSentTo(resetEmail);
      }
    }
  }, []);

  if (!open && variant === 'modal') return null;

  const isPage = variant === 'page';

  const validateEmail = (email) => {
    // Simple email regex
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const validateName = (name) => {
    // Name should be at least 2 characters and contain only letters and spaces
    return name.trim().length >= 2 && /^[a-zA-Z\s]+$/.test(name.trim());
  };

  const validatePhoneNumber = (phone, code) => isValidPhoneNumber(phone, code);

  const trackLoginLocation = (token) => {
    const pageUrl = typeof window !== 'undefined' ? window.location.pathname : '/';
    axios.post('/api/users/track-location', { pageUrl }, {
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  };

  const runPostAuthTasks = async (user, { isNewUser = false, emailOverride = '', nameOverride = '', phoneOverride = '', method } = {}) => {
    try {
      const token = await user.getIdToken();
      trackLoginLocation(token);

      void linkGuestOrdersForCurrentUser(user, token, {
        email: emailOverride || user.email || '',
        phone: phoneOverride || user.phoneNumber || '',
      });

      const authMethod = method
        || (emailOverride ? 'email' : (user.phoneNumber && !user.email ? 'phone' : 'google'));

      if (isNewUser) {
        pushGtmEvent(
          GTM_EVENTS.SIGN_UP,
          { method: authMethod },
          gtmDedupeKey(GTM_EVENTS.SIGN_UP, user.uid),
        );

        axios.post('/api/wallet/bonus', {}, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});

        axios.post('/api/send-welcome-email', {
          email: emailOverride || user.email,
          name: nameOverride || user.displayName || 'Customer',
        }, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch((err) => {
          console.error('Welcome email failed:', err?.response?.data || err?.message || err);
        });
      } else {
        pushGtmEvent(
          GTM_EVENTS.LOGIN,
          { method: authMethod },
          gtmDedupeKey(GTM_EVENTS.LOGIN, user.uid),
        );
        axios.post('/api/send-login-email', {
          email: emailOverride || user.email,
          name: nameOverride || user.displayName || 'Customer',
        }, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch((err) => {
          console.error('Login alert email failed:', err?.response?.data || err?.message || err);
        });
      }
    } catch {
      // Non-blocking background work.
    }
  };

  const finishAuthSuccess = async (user, { isNewUser = false, emailOverride = '', nameOverride = '', phoneOverride = '', method } = {}) => {
    const token = await user.getIdToken();
    const loginMeta = await reportLoginResult({
      email: emailOverride || user.email,
      success: true,
      idToken: token,
    }).catch(() => ({}));

    if (loginMeta.twoFactorRequired) {
      setPendingMfaToken(token);
      setView('mfa');
      setInfo(tx('Enter the verification code sent to your email.', 'أدخل رمز التحقق المرسل إلى بريدك.'));
      await fetch('/api/auth/mfa', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken: token }),
      }).catch(() => {});
      return;
    }

    setMfaVerified(true);
    if (isNewUser && !user.emailVerified) {
      try {
        await sendEmailVerification(user);
      } catch {
        // non-blocking
      }
    }

    onClose();
    void runPostAuthTasks(user, { isNewUser, emailOverride, nameOverride, phoneOverride, method });
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithGooglePopup();
      const isNewUser = result.user.metadata.creationTime === result.user.metadata.lastSignInTime;

      const bonusClaimed = localStorage.getItem('welcomeBonusClaimed');
      if (bonusClaimed === 'true') {
        localStorage.setItem('freeShippingEligible', 'true');
        localStorage.removeItem('welcomeBonusClaimed');
      }

      await finishAuthSuccess(result.user, { isNewUser, method: 'google' });
    } catch (err) {
      console.error('Google sign-in error:', err);
      const errorMessage = getAuthErrorMessage(err, tx('Google sign-in failed. Please try again.', 'فشل تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.'), { provider: 'google' });
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithFacebookPopup();
      const isNewUser = result.user.metadata.creationTime === result.user.metadata.lastSignInTime;

      const bonusClaimed = localStorage.getItem('welcomeBonusClaimed');
      if (bonusClaimed === 'true') {
        localStorage.setItem('freeShippingEligible', 'true');
        localStorage.removeItem('welcomeBonusClaimed');
      }

      await finishAuthSuccess(result.user, { isNewUser, method: 'facebook' });
    } catch (err) {
      console.error('Facebook sign-in error:', err);
      const errorMessage = getAuthErrorMessage(err, tx('Facebook sign-in failed. Please try again.', 'فشل تسجيل الدخول عبر Facebook. يرجى المحاولة مرة أخرى.'), { provider: 'facebook' });
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const openResetView = (channel = 'email') => {
    setView('reset');
    setResetChannel(channel);
    setResetStep(resetToken ? 'code' : 'identify');
    setResetOtp('');
    setError('');
    setInfo('');
    if (channel === 'whatsapp') {
      setCountryCode(UAE_PHONE_CODE);
      setResetToken('');
    }
  };

  const switchResetChannel = (channel) => {
    if (channel === resetChannel) return;
    setResetChannel(channel);
    setResetStep('identify');
    setResetOtp('');
    setResetToken('');
    setResetSentTo('');
    setResetCooldown(0);
    setError('');
    setInfo('');
    if (channel === 'whatsapp') setCountryCode(UAE_PHONE_CODE);
  };

  const handleResetIdentityChange = (nextEmail) => {
    const value = looksLikePhoneNumber(nextEmail) ? '' : nextEmail;
    setEmail(value);
    if (resetToken) setResetToken('');
    if (resetSentTo && value.trim().toLowerCase() !== String(resetSentTo).trim().toLowerCase()) {
      setResetStep('identify');
      setResetOtp('');
      setInfo('');
    }
  };

  const handleForgotSubmit = async (e) => {
    e?.preventDefault?.();
    setError('');
    setInfo('');

    if (resetChannel === 'whatsapp') {
      const phoneError = getPhoneInputError(phoneNumber, UAE_PHONE_CODE, lang);
      if (phoneError) {
        setError(phoneError);
        return;
      }
    } else if (!validateEmail(email)) {
      setError(tx('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صالح.'));
      return;
    }

    const isResend = resetStep === 'code' && resetSentTo && (
      resetChannel === 'whatsapp'
        ? phoneNumber === resetSentTo
        : email.trim().toLowerCase() === String(resetSentTo).trim().toLowerCase()
    );
    if (!isResend && !isMathCaptchaSolved(captcha.question, captchaAnswer)) {
      setError(tx('Please solve the CAPTCHA.', 'يرجى حل اختبار التحقق.'));
      focusCaptchaAnswer();
      return;
    }
    setLoading(true);
    try {
      const data = resetChannel === 'whatsapp'
        ? await requestPasswordReset({
            channel: 'whatsapp',
            phone: phoneNumber,
            phoneCode: UAE_PHONE_CODE,
            captchaChallengeId: captcha.challengeId,
            captchaAnswer,
          })
        : await requestPasswordReset({
            channel: 'email',
            email,
            captchaChallengeId: captcha.challengeId,
            captchaAnswer,
          });
      setInfo(data.message || (resetChannel === 'whatsapp'
        ? tx('If an account exists, a WhatsApp code has been sent.', 'إذا كان الحساب موجودًا، فقد أُرسل رمز واتساب.')
        : tx('If an account exists, a reset code was sent.', 'إذا كان الحساب موجودًا، فقد أُرسل رمز إعادة التعيين.')));
      setResetStep('code');
      setResetSentTo(resetChannel === 'whatsapp' ? phoneNumber : email);
      setResetCooldown(45);
    } catch (err) {
      setError(err.message || tx('Could not send reset code', 'تعذر إرسال رمز إعادة التعيين'));
      void loadCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleResetConfirm = async (e) => {
    e.preventDefault();
    setError('');
    const policy = validatePasswordStrength(password);
    if (!policy.ok) {
      setError(localizePolicyMessage(policy));
      return;
    }
    if (password !== confirmPassword) {
      setError(tx('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
      return;
    }
    if (resetChannel === 'whatsapp') {
      const phoneError = getPhoneInputError(phoneNumber, UAE_PHONE_CODE, lang);
      if (phoneError) {
        setError(phoneError);
        return;
      }
      if (resetOtp.replace(/\D/g, '').length < 4) {
        setError(tx('Enter the 4-digit WhatsApp code.', 'أدخل رمز واتساب المكوّن من 4 أرقام.'));
        return;
      }
    } else if (!validateEmail(email)) {
      setError(tx('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صالح.'));
      return;
    } else if (!resetToken && resetOtp.replace(/\D/g, '').length < 6) {
      setError(tx('Enter the 6-digit email code.', 'أدخل رمز البريد المكوّن من 6 أرقام.'));
      return;
    }
    setLoading(true);
    try {
      await confirmPasswordReset(resetChannel === 'whatsapp'
        ? {
            channel: 'whatsapp',
            phone: phoneNumber,
            phoneCode: UAE_PHONE_CODE,
            otp: resetOtp,
            newPassword: password,
          }
        : {
            channel: 'email',
            email,
            newPassword: password,
            resetToken: resetToken || undefined,
            otp: resetOtp || undefined,
          });
      setInfo(tx('Password updated. Please sign in.', 'تم تحديث كلمة المرور. يرجى تسجيل الدخول.'));
      setView('auth');
      setIsRegister(false);
      setPassword('');
      setConfirmPassword('');
      setResetOtp('');
      setResetToken('');
      setResetStep('identify');
      setResetSentTo('');
    } catch (err) {
      setError(err.message || tx('Could not reset password', 'تعذر إعادة تعيين كلمة المرور'));
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const token = pendingMfaToken || (await auth.currentUser?.getIdToken());
      const res = await fetch('/api/auth/mfa', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: mfaCode, idToken: token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || tx('Invalid code', 'الرمز غير صالح'));
      setMfaVerified(true);
      setView('auth');
      onClose();
      if (auth.currentUser) {
        void runPostAuthTasks(auth.currentUser, { emailOverride: email, method: 'email' });
      }
    } catch (err) {
      setError(err.message || tx('MFA failed', 'فشلت المصادقة متعددة العوامل'));
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppSend = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isRegister) {
      if (!name.trim()) {
        setError(tx('Please enter your full name.', 'يرجى إدخال اسمك الكامل.'));
        return;
      }
      if (!validateName(name)) {
        setError(tx('Name should contain only letters and be at least 2 characters.', 'يجب أن يحتوي الاسم على أحرف فقط وأن يكون حرفين على الأقل.'));
        return;
      }
    }
    if (!phoneNumber.trim()) {
      setError(tx('Please enter your phone number.', 'يرجى إدخال رقم هاتفك.'));
      return;
    }
    if (!validatePhoneNumber(phoneNumber, countryCode)) {
      setError(getPhoneInputError(phoneNumber, countryCode, lang) || tx('Enter a valid UAE mobile number (05xxxxxxxx).', 'أدخل رقم جوال إماراتي صالح (05xxxxxxxx).'));
      return;
    }
    const isResend = whatsappStep === 'otp';
    if (!isResend && !isMathCaptchaSolved(captcha.question, captchaAnswer)) {
      setError(tx('Please solve the CAPTCHA.', 'يرجى حل اختبار التحقق.'));
      focusCaptchaAnswer();
      return;
    }

    setLoading(true);
    try {
      const data = await requestWhatsAppOtp({
        phone: phoneNumber,
        phoneCode: countryCode,
        name,
        captchaChallengeId: captcha.challengeId,
        captchaAnswer,
      });
      setWhatsappStep('otp');
      setWhatsappOtp('');
      setWhatsappCooldown(data.retryAfterSeconds || 45);
      setInfo(data.message || tx('WhatsApp code sent. Check your messages.', 'تم إرسال رمز واتساب. تحقق من رسائلك.'));
      void loadCaptcha();
    } catch (err) {
      setError(err.message || tx('Could not send WhatsApp code.', 'تعذر إرسال رمز واتساب.'));
      if (err.status === 429 && err.data?.retryAfterSeconds) {
        setWhatsappCooldown(err.data.retryAfterSeconds);
      }
      void loadCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleEmailOtpSend = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!isValidEmailAddress(otpEmail)) {
      setError(tx('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صالح.'));
      return;
    }
    const isResend = emailOtpStep === 'otp';
    if (!isResend && !isMathCaptchaSolved(captcha.question, captchaAnswer)) {
      setError(tx('Please solve the CAPTCHA.', 'يرجى حل اختبار التحقق.'));
      focusCaptchaAnswer();
      return;
    }
    setLoading(true);
    try {
      const data = await requestEmailOtp({
        email: otpEmail,
        name,
        captchaChallengeId: captcha.challengeId,
        captchaAnswer,
      });
      setEmailOtpStep('otp');
      setEmailOtp('');
      setEmailOtpCooldown(data.retryAfterSeconds || 45);
      setInfo(data.message || tx('Email code sent. Check your inbox.', 'تم إرسال رمز البريد. تحقق من صندوق الوارد.'));
      void loadCaptcha();
    } catch (err) {
      setError(err.message || tx('Could not send email code.', 'تعذر إرسال رمز البريد.'));
      if (err.status === 429 && err.data?.retryAfterSeconds) {
        setEmailOtpCooldown(err.data.retryAfterSeconds);
      }
      void loadCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleEmailOtpVerify = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (emailOtp.replace(/\D/g, '').length !== 6) {
      setError(tx('Enter the 6-digit email code.', 'أدخل رمز البريد المكوّن من 6 أرقام.'));
      return;
    }
    setLoading(true);
    try {
      await ensureLocalAuthPersistence();
      const data = await verifyEmailOtp({ email: otpEmail, code: emailOtp, name });
      const credential = await signInWithCustomToken(auth, data.customToken);
      await finishAuthSuccess(credential.user, {
        isNewUser: Boolean(data.isNewUser),
        emailOverride: data.email || email,
        nameOverride: data.name || name || 'Customer',
        method: 'email_otp',
      });
    } catch (err) {
      setError(err.message || tx('Could not verify email code.', 'تعذر التحقق من رمز البريد.'));
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppVerify = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (whatsappOtp.replace(/\D/g, '').length !== 4) {
      setError(tx('Enter the 4-digit WhatsApp code.', 'أدخل رمز واتساب المكوّن من 4 أرقام.'));
      return;
    }

    setLoading(true);
    try {
      await ensureLocalAuthPersistence();
      const data = await verifyWhatsAppOtp({
        phone: phoneNumber,
        phoneCode: countryCode,
        code: whatsappOtp,
        name,
      });
      const credential = await signInWithCustomToken(auth, data.customToken);
      await finishAuthSuccess(credential.user, {
        isNewUser: Boolean(data.isNewUser),
        emailOverride: data.email || '',
        nameOverride: data.name || name || 'Customer',
        phoneOverride: data.phone || `${countryCode}${phoneNumber}`,
        method: 'whatsapp',
      });
    } catch (err) {
      setError(err.message || tx('Could not verify WhatsApp code.', 'تعذر التحقق من رمز واتساب.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isRegister) {
      if (!name.trim()) {
        setError(tx('Please enter your full name.', 'يرجى إدخال اسمك الكامل.'));
        return;
      }
      if (!validateName(name)) {
        setError(tx('Name should contain only letters and be at least 2 characters.', 'يجب أن يحتوي الاسم على أحرف فقط وأن يكون حرفين على الأقل.'));
        return;
      }
      if (!phoneNumber.trim()) {
        setError(tx('Please enter your phone number.', 'يرجى إدخال رقم هاتفك.'));
        return;
      }
      if (!validatePhoneNumber(phoneNumber, countryCode)) {
        setError(getPhoneInputError(phoneNumber, countryCode, lang) || getPhoneInputHint(countryCode, lang));
        return;
      }
      if (!validateEmail(email)) {
        setError(tx('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صالح.'));
        return;
      }
      const policy = validatePasswordStrength(password);
      if (!policy.ok) {
        setError(localizePolicyMessage(policy));
        return;
      }
      if (password !== confirmPassword) {
        setError(tx('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
        return;
      }
    } else {
      if (!email.trim() || !validateEmail(email)) {
        setError(tx('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صالح.'));
        return;
      }
      if (!password.trim()) {
        setError(tx('Please enter your password.', 'يرجى إدخال كلمة المرور.'));
        return;
      }
    }

    if (!isMathCaptchaSolved(captcha.question, captchaAnswer)) {
      setError(tx('Please solve the CAPTCHA.', 'يرجى حل اختبار التحقق.'));
      focusCaptchaAnswer();
      return;
    }

    setLoading(true);
    try {
      await ensureLocalAuthPersistence();
      await runPreLogin({
        email,
        captchaChallengeId: captcha.challengeId,
        captchaAnswer,
      });

      if (isRegister) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        if (name) {
          await updateProfile(userCredential.user, { displayName: name });
        }

        const bonusClaimed = localStorage.getItem('welcomeBonusClaimed');
        if (bonusClaimed === 'true') {
          localStorage.setItem('freeShippingEligible', 'true');
          localStorage.removeItem('welcomeBonusClaimed');
        }

        await finishAuthSuccess(userCredential.user, {
          isNewUser: true,
          emailOverride: email,
          nameOverride: name,
          phoneOverride: `${countryCode}${phoneNumber}`,
          method: 'email',
        });
      } else {
        try {
          const userCredential = await signInWithEmailAndPassword(auth, email, password);
          await finishAuthSuccess(userCredential.user, {
            emailOverride: email,
            nameOverride: userCredential.user.displayName || name || 'Customer',
            method: 'email',
          });
        } catch (authErr) {
          await reportLoginResult({ email, success: false });
          void loadCaptcha();
          throw authErr;
        }
      }
    } catch (err) {
      if (err.status === 423) {
        setError(err.data?.error || tx('Account locked. Try again later.', 'الحساب مقفل. حاول مرة أخرى لاحقًا.'));
      } else {
        setError(getAuthErrorMessage(err, err.message || tx('Sign in failed. Please try again.', 'فشل تسجيل الدخول. يرجى المحاولة مرة أخرى.'), { provider: 'email' }));
      }
      void loadCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className={isPage
        ? 'min-h-screen flex items-center justify-center bg-gray-50 p-4'
        : 'fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4'
      }
      onMouseDown={isPage ? undefined : (event) => {
        backdropPressedRef.current = event.target === event.currentTarget;
      }}
      onMouseUp={isPage ? undefined : (event) => {
        const pressedBackdrop = backdropPressedRef.current;
        backdropPressedRef.current = false;
        if (pressedBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white w-full max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex relative"
        style={{ maxWidth: modalSettings.sideImage ? '800px' : '448px' }}
        onMouseDown={(event) => {
          backdropPressedRef.current = false;
          event.stopPropagation();
        }}
        onMouseUp={(event) => {
          backdropPressedRef.current = false;
          event.stopPropagation();
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {!isPage ? (
        <button
          type="button"
          className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow-md ring-1 ring-black/10 transition hover:bg-white hover:text-black"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={20} />
        </button>
        ) : null}

        {/* Left Column - Side Image (only when image is set) */}
        {modalSettings.sideImage && (
          <div className="hidden sm:block relative w-[45%] flex-shrink-0 overflow-hidden bg-gradient-to-br from-amber-200 via-amber-100 to-yellow-100">
            {modalSettings.sideImageClickable && modalSettings.sideImageLink ? (
              <Link href={modalSettings.sideImageLink} onClick={onClose} className="block w-full h-full">
                <Image
                  src={modalSettings.sideImage}
                  alt="Sign In Banner"
                  fill
                  style={{ objectFit: 'cover' }}
                  priority
                  unoptimized
                />
                {modalSettings.showCtaButton && (
                  <div className="absolute bottom-6 left-0 right-0 flex justify-center px-4">
                    <span className="bg-gray-900 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow hover:bg-gray-700 transition">
                      {modalSettings.ctaButtonText === 'Shop Now' ? tx('Shop Now', 'تسوق الآن') : modalSettings.ctaButtonText}
                    </span>
                  </div>
                )}
              </Link>
            ) : (
              <>
                <Image
                  src={modalSettings.sideImage}
                  alt="Sign In Banner"
                  fill
                  style={{ objectFit: 'cover' }}
                  priority
                  unoptimized
                />
                {modalSettings.showCtaButton && (
                  <div className="absolute bottom-6 left-0 right-0 flex justify-center px-4">
                    {modalSettings.ctaButtonLink ? (
                      <Link href={modalSettings.ctaButtonLink} onClick={onClose} className="bg-gray-900 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow hover:bg-gray-700 transition">
                        {modalSettings.ctaButtonText === 'Shop Now' ? tx('Shop Now', 'تسوق الآن') : modalSettings.ctaButtonText}
                      </Link>
                    ) : (
                      <span className="bg-gray-900 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow">
                        {modalSettings.ctaButtonText === 'Shop Now' ? tx('Shop Now', 'تسوق الآن') : modalSettings.ctaButtonText}
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Right Column - Form */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-1">{tx("Hala! Let's get started", 'هلا! لنبدأ')}</h2>
          <p className="text-gray-600 text-xs sm:text-sm mb-3 sm:mb-4">{tx('Create account or sign in to your account', 'أنشئ حسابًا أو سجّل الدخول إلى حسابك')}</p>

          {bonusMessage && isRegister && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {bonusMessage}
            </div>
          )}

          {/* Tab Buttons */}
          {view === 'auth' ? (
          <div className="flex gap-2 sm:gap-3 mb-3 sm:mb-4">
            <button
              type="button"
              onClick={() => setIsRegister(false)}
              className={`flex-1 py-2 sm:py-2.5 px-3 sm:px-4 rounded-lg font-semibold transition text-sm ${
                !isRegister
                  ? 'bg-gray-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tx('Log in', 'تسجيل الدخول')}
            </button>
            <button
              type="button"
              onClick={() => setIsRegister(true)}
              className={`flex-1 py-2 sm:py-2.5 px-3 sm:px-4 rounded-lg font-semibold transition text-sm ${
                isRegister
                  ? 'bg-gray-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tx('Sign up', 'إنشاء حساب')}
            </button>
          </div>
          ) : null}

          {view === 'reset' ? (
            <form
              className="flex flex-col gap-3"
              onSubmit={resetStep === 'code' ? handleResetConfirm : handleForgotSubmit}
            >
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-2 text-slate-800">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm ${resetChannel === 'whatsapp' ? 'text-[#128C7E]' : ''}`}>
                    {resetChannel === 'whatsapp' ? <MessageCircle size={16} /> : <KeyRound size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {resetChannel === 'whatsapp' ? tx('Reset with WhatsApp', 'إعادة التعيين عبر واتساب') : tx('Reset with email', 'إعادة التعيين عبر البريد')}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {resetChannel === 'whatsapp'
                        ? tx('We will send a 4-digit code to this UAE number.', 'سنرسل رمزًا من 4 أرقام إلى هذا الرقم الإماراتي.')
                        : tx('We will send a 6-digit code to this email.', 'سنرسل رمزًا من 6 أرقام إلى هذا البريد.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => switchResetChannel(resetChannel === 'whatsapp' ? 'email' : 'whatsapp')}
                  className="mt-3 text-xs font-medium text-slate-600 hover:underline"
                >
                  {resetChannel === 'whatsapp' ? tx('Use email instead', 'استخدم البريد بدلًا من ذلك') : tx('Use WhatsApp instead', 'استخدم واتساب بدلًا من ذلك')}
                </button>
              </div>

              {resetChannel === 'email' ? (
                <div>
                  <input
                    type="email"
                    name="reset-email"
                    autoComplete="email"
                    placeholder={tx('Enter your email', 'أدخل بريدك الإلكتروني')}
                    readOnly={resetStep === 'code'}
                    disabled={resetStep === 'code'}
                    className={`w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400 ${
                      resetStep === 'code' ? 'bg-slate-50 text-slate-600' : 'bg-white'
                    }`}
                    value={email}
                    onChange={(e) => handleResetIdentityChange(e.target.value)}
                    required
                  />
                  {resetStep === 'code' ? (
                    <button
                      type="button"
                      className="mt-1 text-xs font-medium text-slate-600 hover:underline"
                      onClick={() => {
                        setResetStep('identify');
                        setResetOtp('');
                        setInfo('');
                        setResetSentTo('');
                      }}
                    >
                      Change email
                    </button>
                  ) : null}
                </div>
              ) : (
                <div>
                  <div className="flex gap-3">
                    <span className="flex h-[42px] shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800">
                      {UAE_PHONE_CODE}
                    </span>
                    <input
                      type="tel"
                      name="reset-phone"
                      autoComplete="tel-national"
                      placeholder={getPhonePlaceholder(UAE_PHONE_CODE)}
                      readOnly={resetStep === 'code'}
                      disabled={resetStep === 'code'}
                      className={`min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm tracking-wide outline-none focus:border-slate-400 ${
                        resetStep === 'code' ? 'bg-slate-50 text-slate-600' : 'bg-white'
                      }`}
                      value={formatPhoneDisplay(phoneNumber)}
                      onChange={(e) => {
                        const next = clampPhoneInput(e.target.value, UAE_PHONE_CODE);
                        setPhoneNumber(next);
                        if (resetToken) setResetToken('');
                        if (resetSentTo && next !== resetSentTo) {
                          setResetStep('identify');
                          setResetOtp('');
                          setInfo('');
                        }
                      }}
                      required
                    />
                  </div>
                  {resetStep === 'code' ? (
                    <button
                      type="button"
                      className="mt-1 text-xs font-medium text-slate-600 hover:underline"
                      onClick={() => {
                        setResetStep('identify');
                        setResetOtp('');
                        setInfo('');
                        setResetSentTo('');
                      }}
                    >
                      {tx('Change number', 'تغيير الرقم')}
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-gray-500">{getPhoneInputHint(UAE_PHONE_CODE, lang)}</p>
                  )}
                </div>
              )}

              {resetStep === 'code' && !resetToken ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-600">
                      {resetChannel === 'whatsapp' ? tx('WhatsApp code', 'رمز واتساب') : tx('Email code', 'رمز البريد')}
                    </p>
                    <button
                      type="button"
                      className="text-xs font-medium text-slate-700 hover:underline disabled:text-gray-400"
                      disabled={loading || resetCooldown > 0}
                      onClick={handleForgotSubmit}
                    >
                      {resetCooldown > 0 ? tx(`Resend in ${resetCooldown}s`, `إعادة الإرسال خلال ${resetCooldown} ث`) : tx('Resend code', 'إعادة إرسال الرمز')}
                    </button>
                  </div>
                  <OtpInput
                    value={resetOtp}
                    onChange={setResetOtp}
                    length={resetChannel === 'whatsapp' ? 4 : 6}
                    autoFocus
                    disabled={loading}
                  />
                </div>
              ) : null}

              {resetStep === 'code' ? (
                <>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder={tx('New password', 'كلمة المرور الجديدة')}
                      className="w-full rounded-xl border border-slate-200 py-2.5 ps-3 pe-10 text-sm outline-none focus:border-slate-400"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                      aria-label={showPassword ? tx('Hide password', 'إخفاء كلمة المرور') : tx('Show password', 'إظهار كلمة المرور')}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder={tx('Confirm new password', 'تأكيد كلمة المرور الجديدة')}
                      className="w-full rounded-xl border border-slate-200 py-2.5 ps-3 pe-10 text-sm outline-none focus:border-slate-400"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((value) => !value)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                      aria-label={showConfirmPassword ? tx('Hide password', 'إخفاء كلمة المرور') : tx('Show password', 'إظهار كلمة المرور')}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-500">{tx('Min 8 chars, upper, lower, number, special character.', '8 أحرف على الأقل مع حرف كبير وصغير ورقم ورمز خاص.')}</p>
                </>
              ) : null}

              {resetStep === 'identify' && captcha.question ? (
                <CaptchaField
                  question={captcha.question}
                  value={captchaAnswer}
                  onChange={setCaptchaAnswer}
                  onRefresh={() => void loadCaptcha()}
                  onReady={setCaptchaConfirmed}
                  inputRef={captchaInputRef}
                  isArabic={isArabic}
                />
              ) : null}

              {error ? <div className="text-red-500 text-xs bg-red-50 p-2 rounded-lg">{error}</div> : null}
              {info ? <div className="text-green-700 text-xs bg-green-50 p-2 rounded-lg">{info}</div> : null}

              {resetStep === 'identify' ? (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#C8F404] py-2.5 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300] disabled:opacity-50"
                >
                  {loading ? <><Loader2 size={16} className="animate-spin" /> {tx('Sending…', 'جارٍ الإرسال…')}</> : (resetChannel === 'whatsapp' ? tx('Send WhatsApp code', 'إرسال رمز واتساب') : tx('Send email code', 'إرسال رمز البريد'))}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#C8F404] py-2.5 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300] disabled:opacity-50"
                >
                  {loading ? <><Loader2 size={16} className="animate-spin" /> {tx('Updating…', 'جارٍ التحديث…')}</> : tx('Update password', 'تحديث كلمة المرور')}
                </button>
              )}
              <button
                type="button"
                className="text-sm text-gray-600"
                onClick={() => {
                  setView('auth');
                  setError('');
                  setInfo('');
                  setResetStep('identify');
                  setResetOtp('');
                  setResetToken('');
                }}
              >
                {tx('Back to sign in', 'العودة لتسجيل الدخول')}
              </button>
            </form>
          ) : null}

          {view === 'mfa' ? (
            <form className="flex flex-col gap-2.5 sm:gap-3" onSubmit={handleMfaVerify}>
              <p className="text-sm text-gray-600">{tx('Multi-factor authentication — enter the code from your email.', 'المصادقة متعددة العوامل — أدخل الرمز من بريدك.')}</p>
              <OtpInput
                value={mfaCode}
                onChange={setMfaCode}
                length={6}
                autoFocus
                disabled={loading}
              />
              {error ? <div className="text-red-500 text-xs bg-red-50 p-2 rounded-lg">{error}</div> : null}
              {info ? <div className="text-green-700 text-xs bg-green-50 p-2 rounded-lg">{info}</div> : null}
              <button type="submit" disabled={loading} className="flex items-center justify-center gap-2 bg-gray-800 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-50">
                {loading ? <><Loader2 size={16} className="animate-spin" /> {tx('Verifying…', 'جارٍ التحقق…')}</> : tx('Verify', 'تحقق')}
              </button>
            </form>
          ) : null}

          {view === 'otp' ? (
          <form
            key={otpChannel}
            className="flex flex-col gap-2.5 sm:gap-3"
            autoComplete="off"
            onSubmit={otpChannel === 'email'
              ? (emailOtpStep === 'otp' ? handleEmailOtpVerify : handleEmailOtpSend)
              : (whatsappStep === 'otp' ? handleWhatsAppVerify : handleWhatsAppSend)}
          >
            <p className="text-sm text-gray-600">{tx('Choose how you want to receive your login code.', 'اختر كيف تريد استلام رمز الدخول.')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => switchOtpChannel('email')}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border px-2 text-xs font-semibold transition sm:text-sm ${
                  otpChannel === 'email'
                    ? 'border-slate-800 bg-slate-800 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Mail size={16} className="shrink-0" />
                {tx('Email OTP', 'رمز البريد')}
              </button>
              <button
                type="button"
                onClick={() => switchOtpChannel('whatsapp')}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border px-2 text-xs font-semibold transition sm:text-sm ${
                  otpChannel === 'whatsapp'
                    ? 'border-[#25D366] bg-[#25D366] text-white shadow-sm'
                    : 'border-[#25D366]/25 bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/15'
                }`}
              >
                <MessageCircle size={16} className="shrink-0" />
                {tx('WhatsApp OTP', 'رمز واتساب')}
              </button>
            </div>

            {otpChannel === 'email' ? (
              <>
                <input
                  key={`otp-email-${formNonce}`}
                  type="email"
                  name={`otp-email-${formNonce}`}
                  autoComplete="off"
                  inputMode="email"
                  placeholder={tx('Enter your email', 'أدخل بريدك الإلكتروني')}
                  className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm w-full"
                  value={otpEmail}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (looksLikePhoneNumber(next)) {
                      setOtpEmail('');
                      return;
                    }
                    setOtpEmail(next);
                    if (emailOtpStep === 'otp') {
                      setEmailOtpStep('email');
                      setEmailOtp('');
                      setInfo('');
                    }
                  }}
                  required
                />
                {emailOtpStep === 'otp' ? (
                  <div>
                    <OtpInput
                      value={emailOtp}
                      onChange={setEmailOtp}
                      length={6}
                      autoFocus
                      disabled={loading}
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className="text-xs text-gray-600 hover:underline"
                        onClick={() => { setEmailOtpStep('email'); setEmailOtp(''); setError(''); setInfo(''); }}
                      >
                        {tx('Change email', 'تغيير البريد')}
                      </button>
                      <button
                        type="button"
                        className="text-xs text-gray-700 hover:underline disabled:text-gray-400"
                        disabled={loading || emailOtpCooldown > 0}
                        onClick={handleEmailOtpSend}
                      >
                        {emailOtpCooldown > 0 ? tx(`Resend in ${emailOtpCooldown}s`, `إعادة الإرسال خلال ${emailOtpCooldown} ث`) : tx('Resend code', 'إعادة إرسال الرمز')}
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div>
                  <div className="flex gap-3">
                    <span className="flex h-[42px] shrink-0 items-center rounded-lg border border-gray-300 bg-gray-50 px-3 text-sm font-medium text-gray-800">
                      {UAE_PHONE_CODE}
                    </span>
                    <input
                      type="tel"
                      name="otp-phone"
                      autoComplete="tel-national"
                      placeholder={getPhonePlaceholder(UAE_PHONE_CODE)}
                      className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm tracking-wide"
                      value={formatPhoneDisplay(phoneNumber)}
                      onChange={(e) => setPhoneNumber(clampPhoneInput(e.target.value, UAE_PHONE_CODE))}
                      required
                      disabled={whatsappStep === 'otp'}
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{getPhoneInputHint(UAE_PHONE_CODE, lang)}</p>
                  {phoneNumber && getPhoneInputError(phoneNumber, UAE_PHONE_CODE, lang) ? (
                    <p className="mt-1 text-xs text-red-600">{getPhoneInputError(phoneNumber, UAE_PHONE_CODE, lang)}</p>
                  ) : null}
                </div>
                {whatsappStep === 'otp' ? (
                  <div>
                    <OtpInput
                      value={whatsappOtp}
                      onChange={setWhatsappOtp}
                      length={4}
                      autoFocus
                      disabled={loading}
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className="text-xs text-gray-600 hover:underline"
                        onClick={() => { setWhatsappStep('phone'); setWhatsappOtp(''); setError(''); setInfo(''); }}
                      >
                        {tx('Change number', 'تغيير الرقم')}
                      </button>
                      <button
                        type="button"
                        className="text-xs text-gray-700 hover:underline disabled:text-gray-400"
                        disabled={loading || whatsappCooldown > 0}
                        onClick={handleWhatsAppSend}
                      >
                        {whatsappCooldown > 0 ? tx(`Resend in ${whatsappCooldown}s`, `إعادة الإرسال خلال ${whatsappCooldown} ث`) : tx('Resend code', 'إعادة إرسال الرمز')}
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            )}

            {captcha.question && (
              (otpChannel === 'email' && emailOtpStep === 'email')
              || (otpChannel === 'whatsapp' && whatsappStep === 'phone')
            ) ? (
              <CaptchaField
                question={captcha.question}
                value={captchaAnswer}
                onChange={setCaptchaAnswer}
                onRefresh={() => void loadCaptcha()}
                onReady={setCaptchaConfirmed}
                inputRef={captchaInputRef}
                isArabic={isArabic}
              />
            ) : null}

            {error ? <div className="text-red-500 text-xs bg-red-50 p-2 rounded-lg">{error}</div> : null}
            {info ? <div className="text-green-700 text-xs bg-green-50 p-2 rounded-lg">{info}</div> : null}

            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-900 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {otpChannel === 'email'
                    ? (emailOtpStep === 'otp' ? tx('Verifying…', 'جارٍ التحقق…') : tx('Sending…', 'جارٍ الإرسال…'))
                    : (whatsappStep === 'otp' ? tx('Verifying…', 'جارٍ التحقق…') : tx('Sending…', 'جارٍ الإرسال…'))}
                </>
              ) : otpChannel === 'email'
                ? (emailOtpStep === 'otp' ? tx('Verify & continue', 'تحقق وتابع') : tx('Send email code', 'إرسال رمز البريد'))
                : (whatsappStep === 'otp' ? tx('Verify & continue', 'تحقق وتابع') : tx('Send WhatsApp code', 'إرسال رمز واتساب'))}
            </button>
            <button type="button" className="text-sm text-gray-600" onClick={closeOtpLogin}>
              {tx('Back to email login', 'العودة لتسجيل الدخول بالبريد')}
            </button>
          </form>
          ) : null}

          {/* Form */}
          {view === 'auth' ? (
          <form key={`auth-form-${formNonce}`} className="flex flex-col gap-2.5 sm:gap-3" autoComplete="off" onSubmit={handleSubmit}>
            {isRegister && (
              <div>
                <input
                  type="text"
                  placeholder={tx('Enter your full name', 'أدخل اسمك الكامل')}
                  className={`border rounded-lg px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent text-xs sm:text-sm w-full placeholder:text-gray-400 placeholder:opacity-100 ${
                    fieldErrors.name ? 'border-red-500' : 'border-gray-300'
                  }`}
                  value={name}
                  onChange={e => {
                    const value = e.target.value;
                    setName(value);
                    
                    // Real-time validation
                    if (!value.trim()) {
                      setFieldErrors(prev => ({ ...prev, name: tx('Name is required', 'الاسم مطلوب') }));
                    } else if (!/^[a-zA-Z\s]+$/.test(value.trim())) {
                      setFieldErrors(prev => ({ ...prev, name: tx('Name should contain only letters', 'يجب أن يحتوي الاسم على أحرف فقط') }));
                    } else if (value.trim().length < 2) {
                      setFieldErrors(prev => ({ ...prev, name: tx('Name should be at least 2 characters', 'يجب أن يكون الاسم حرفين على الأقل') }));
                    } else {
                      setFieldErrors(prev => ({ ...prev, name: '' }));
                    }
                  }}
                  onBlur={() => {
                    if (!name.trim()) {
                      setFieldErrors(prev => ({ ...prev, name: tx('Name is required', 'الاسم مطلوب') }));
                    }
                  }}
                  required
                />
                {fieldErrors.name && (
                  <div className="text-red-600 text-xs mt-1">{fieldErrors.name}</div>
                )}
              </div>
            )}
            {isRegister && (
              <div>
                <div className="flex gap-3">
                  <CountryCodePicker
                    value={countryCode}
                    disabled={false}
                    onChange={(code) => {
                      setCountryCode(code);
                      setPhoneNumber('');
                      setFieldErrors(prev => ({ ...prev, phone: '' }));
                    }}
                  />
                  <input
                    type="tel"
                    placeholder={getPhonePlaceholder(countryCode)}
                    className={`min-w-0 flex-1 rounded-lg border px-4 py-2 sm:py-2.5 tracking-wide focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent text-xs sm:text-sm placeholder:text-gray-400 placeholder:opacity-100 ${
                      fieldErrors.phone ? 'border-red-500' : 'border-gray-300'
                    }`}
                    value={formatPhoneDisplay(phoneNumber)}
                    onChange={e => {
                      const value = clampPhoneInput(e.target.value, countryCode);
                      setPhoneNumber(value);
                      if (!value) {
                        setFieldErrors(prev => ({ ...prev, phone: tx('Phone number is required', 'رقم الهاتف مطلوب') }));
                      } else {
                        setFieldErrors(prev => ({
                          ...prev,
                          phone: getPhoneInputError(value, countryCode, lang) || '',
                        }));
                      }
                    }}
                    onBlur={() => {
                      if (!phoneNumber) {
                        setFieldErrors(prev => ({ ...prev, phone: tx('Phone number is required', 'رقم الهاتف مطلوب') }));
                      } else {
                        setFieldErrors(prev => ({
                          ...prev,
                          phone: getPhoneInputError(phoneNumber, countryCode, lang) || '',
                        }));
                      }
                    }}
                    required
                  />
                </div>
                {fieldErrors.phone ? (
                  <div className="text-red-600 text-xs mt-1">{fieldErrors.phone}</div>
                ) : (
                  <div className="text-gray-500 text-xs mt-1">
                    {getPhoneInputHint(countryCode, lang)}
                  </div>
                )}
              </div>
            )}
            <>
            <div>
              <input
                key={`login-email-${formNonce}`}
                type="email"
                name={`login-email-${formNonce}`}
                autoComplete="off"
                placeholder={tx('Enter your email', 'أدخل بريدك الإلكتروني')}
                className={`border rounded-lg px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent text-xs sm:text-sm w-full placeholder:text-gray-400 placeholder:opacity-100 ${
                  fieldErrors.email ? 'border-red-500' : 'border-gray-300'
                }`}
                value={email}
                onChange={e => {
                  const emailValue = e.target.value;
                  if (looksLikePhoneNumber(emailValue)) {
                    setEmail('');
                    setFieldErrors(prev => ({ ...prev, email: '' }));
                    return;
                  }
                  setEmail(emailValue);
                  if (!emailValue) {
                    setFieldErrors(prev => ({ ...prev, email: tx('Email is required', 'البريد الإلكتروني مطلوب') }));
                  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
                    setFieldErrors(prev => ({ ...prev, email: tx('Please enter a valid email', 'يرجى إدخال بريد إلكتروني صالح') }));
                  } else {
                    setFieldErrors(prev => ({ ...prev, email: '' }));
                  }
                }}
                onBlur={() => {
                  if (!email) {
                    setFieldErrors(prev => ({ ...prev, email: tx('Email is required', 'البريد الإلكتروني مطلوب') }));
                  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    setFieldErrors(prev => ({ ...prev, email: tx('Please enter a valid email', 'يرجى إدخال بريد إلكتروني صالح') }));
                  }
                }}
                required
              />
              {fieldErrors.email && (
                <div className="text-red-600 text-xs mt-1">{fieldErrors.email}</div>
              )}
            </div>
            <div>
              <div className="relative">
                <input
                  key={`login-password-${formNonce}`}
                  type={showPassword ? "text" : "password"}
                  name={`login-password-${formNonce}`}
                  autoComplete="new-password"
                  placeholder={tx('Enter your password', 'أدخل كلمة المرور')}
                  className={`border rounded-lg py-2 ps-3 pe-10 sm:py-2.5 sm:ps-4 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent text-xs sm:text-sm w-full placeholder:text-gray-400 placeholder:opacity-100 ${
                    fieldErrors.password ? 'border-red-500' : 'border-gray-300'
                  }`}
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    
                    // Real-time validation for both login and register
                    const pwdValue = e.target.value;
                    if (!pwdValue) {
                      setFieldErrors(prev => ({ ...prev, password: tx('Password is required', 'كلمة المرور مطلوبة') }));
                    } else if (pwdValue.length < 6) {
                      setFieldErrors(prev => ({ ...prev, password: tx('Password must be at least 6 characters', 'يجب أن تكون كلمة المرور 6 أحرف على الأقل') }));
                    } else if (isRegister) {
                      const policy = validatePasswordStrength(pwdValue);
                      setFieldErrors(prev => ({
                        ...prev,
                        password: policy.ok ? '' : localizePolicyMessage(policy),
                      }));
                    } else {
                      setFieldErrors(prev => ({ ...prev, password: '' }));
                    }
                  }}
                  onBlur={() => {
                    const pwdValue = password;
                    if (!pwdValue) {
                      setFieldErrors(prev => ({ ...prev, password: tx('Password is required', 'كلمة المرور مطلوبة') }));
                    } else if (pwdValue.length < 6) {
                      setFieldErrors(prev => ({ ...prev, password: tx('Password must be at least 6 characters', 'يجب أن تكون كلمة المرور 6 أحرف على الأقل') }));
                    }
                  }}
                  minLength={isRegister ? 8 : 6}
                  required
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !captcha.question || isMathCaptchaSolved(captcha.question, captchaAnswer)) return;
                    event.preventDefault();
                    focusCaptchaAnswer();
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  aria-label={showPassword ? tx('Hide password', 'إخفاء كلمة المرور') : tx('Show password', 'إظهار كلمة المرور')}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password && (
                <div className="text-red-600 text-xs mt-1">{fieldErrors.password}</div>
              )}
              {isRegister ? (
                <div className="text-gray-500 text-[11px] mt-1">
                  {tx('Min 8 characters with upper, lower, number, and special character.', '8 أحرف على الأقل مع حرف كبير وصغير ورقم ورمز خاص.')}
                </div>
              ) : null}
            </div>
            {isRegister && (
              <div>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder={tx('Confirm your password', 'أكد كلمة المرور')}
                    className={`border rounded-lg py-2 ps-3 pe-10 sm:py-2.5 sm:ps-4 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent text-xs sm:text-sm w-full placeholder:text-gray-400 placeholder:opacity-100 ${
                      fieldErrors.confirmPassword ? 'border-red-500' : 'border-gray-300'
                    }`}
                    value={confirmPassword}
                    onChange={e => {
                      setConfirmPassword(e.target.value);
                      
                      // Real-time validation
                      const confirmValue = e.target.value;
                      if (!confirmValue) {
                        setFieldErrors(prev => ({ ...prev, confirmPassword: tx('Please confirm your password', 'يرجى تأكيد كلمة المرور') }));
                      } else if (confirmValue !== password) {
                        setFieldErrors(prev => ({ ...prev, confirmPassword: tx('Passwords do not match', 'كلمتا المرور غير متطابقتين') }));
                      } else {
                        setFieldErrors(prev => ({ ...prev, confirmPassword: '' }));
                      }
                    }}
                    onBlur={() => {
                      if (!confirmPassword) {
                        setFieldErrors(prev => ({ ...prev, confirmPassword: tx('Please confirm your password', 'يرجى تأكيد كلمة المرور') }));
                      } else if (confirmPassword !== password) {
                        setFieldErrors(prev => ({ ...prev, confirmPassword: tx('Passwords do not match', 'كلمتا المرور غير متطابقتين') }));
                      }
                    }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    aria-label={showConfirmPassword ? tx('Hide password', 'إخفاء كلمة المرور') : tx('Show password', 'إظهار كلمة المرور')}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <div className="text-red-600 text-xs mt-1">{fieldErrors.confirmPassword}</div>
                )}
              </div>
            )}
            </>
            
            {captcha.question ? (
              <CaptchaField
                question={captcha.question}
                value={captchaAnswer}
                onChange={setCaptchaAnswer}
                onRefresh={() => void loadCaptcha()}
                onReady={setCaptchaConfirmed}
                inputRef={captchaInputRef}
                isArabic={isArabic}
              />
            ) : null}

            {error && (
              <div className="text-red-500 text-xs sm:text-sm bg-red-50 p-2 rounded-lg">
                {error}
              </div>
            )}
            {info && (
              <div className="text-green-700 text-xs sm:text-sm bg-green-50 p-2 rounded-lg">
                {info}
              </div>
            )}

            {!isRegister ? (
              <button
                type="button"
                className="text-left text-xs text-blue-600 hover:underline"
                onClick={() => openResetView('email')}
              >
                {tx('Forgot password?', 'نسيت كلمة المرور؟')}
              </button>
            ) : null}

            <button
              type="submit"
              className="flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-900 text-white font-semibold py-2 sm:py-2.5 rounded-lg transition text-xs sm:text-sm disabled:opacity-50"
              disabled={loading}
            >
              {loading ? <><Loader2 size={16} className="animate-spin" /> {tx('Loading…', 'جارٍ التحميل…')}</> : tx('CONTINUE', 'متابعة')}
            </button>
          </form>
          ) : null}

          {view === 'auth' ? (
          <>
          {/* Divider */}
          <div className="flex items-center gap-2 sm:gap-3 my-3 sm:my-4">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-gray-400">{tx('Or continue with', 'أو تابع عبر')}</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Social Sign In */}
          <div className="mb-3 grid grid-cols-1 gap-2.5 sm:mb-5 sm:grid-cols-2 sm:gap-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="group flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:shadow disabled:opacity-50"
            >
              <Image src={GoogleIcon} alt="" width={18} height={18} style={{ objectFit: 'contain' }} />
              <span>Google</span>
            </button>

            <button
              type="button"
              onClick={handleFacebookSignIn}
              disabled={loading}
              className="group flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#1877F2]/20 bg-[#1877F2] px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#166fe5] hover:shadow disabled:opacity-50"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94z" />
              </svg>
              <span>Facebook</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openOtpLogin('whatsapp')}
            disabled={loading}
            className="mb-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:shadow disabled:opacity-50 sm:mb-5"
          >
            <KeyRound size={16} className="shrink-0 text-slate-600" />
            <span>{tx('Login with OTP', 'الدخول برمز التحقق')}</span>
          </button>

          {/* Terms & Privacy */}
          <p className="text-xs text-gray-500 text-center">
            {tx('By continuing, I confirm that I have read the', 'بالمتابعة أؤكد أنني قرأت')}{' '}
            <a href="/privacy-policy" className="text-blue-600 hover:underline">
              {tx('Privacy Policy', 'سياسة الخصوصية')}
            </a>
          </p>
          </>
          ) : null}

          {isPage ? (
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full text-center text-sm text-gray-600 hover:text-gray-900 transition"
            >
              {tx('Continue shopping', 'متابعة التسوق')}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default SignInModal;
