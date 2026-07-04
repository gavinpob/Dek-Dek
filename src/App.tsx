import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  setDoc
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  GraduationCap, 
  Calendar, 
  ChevronRight, 
  Image as ImageIcon, 
  MapPin, 
  Phone, 
  Mail, 
  Facebook, 
  Youtube, 
  Lock, 
  User as UserIcon, 
  LogOut, 
  Plus, 
  Trash2, 
  Edit, 
  X, 
  Settings, 
  Globe, 
  Award, 
  BookOpen, 
  Users, 
  CheckCircle2, 
  Menu,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { db, auth, googleProvider, ADMIN_EMAIL, seedInitialDataIfEmpty } from './firebase';
import { NewsItem, GalleryItem, SchoolInfo } from './types';
import { handleFirestoreError, OperationType } from './firestore-error';

export default function App() {
  // Application Data States
  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [galleryList, setGalleryList] = useState<GalleryItem[]>([]);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  
  // Auth & Admin States
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // UI States
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  
  // Modals & Panels
  const [isInternalPortalOpen, setIsInternalPortalOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [adminActiveTab, setAdminActiveTab] = useState<'news' | 'gallery' | 'info'>('news');
  
  // Admin Form States
  const [newsForm, setNewsForm] = useState({ id: '', title: '', content: '', image: '', date: '' });
  const [galleryForm, setGalleryForm] = useState({ id: '', image: '', caption: '', date: '' });
  const [schoolInfoForm, setSchoolInfoForm] = useState<SchoolInfo | null>(null);

  // Status/Messages
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Show Temporary Status Message helper
  const showStatus = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ text, type });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // 1. Initial Seeding and Database Listeners
  useEffect(() => {
    // Seed initial data once
    seedInitialDataIfEmpty();

    // Listen to School Info
    const unsubInfo = onSnapshot(doc(db, "school_info", "general"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as SchoolInfo;
        setSchoolInfo(data);
        setSchoolInfoForm(data);
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, "school_info/general");
    });

    // Listen to News (ordered by date or ID, since we can't fully guarantee timestamp order on first-load mock dates, we'll sort manually or use query)
    const newsQuery = query(collection(db, "news"));
    const unsubNews = onSnapshot(newsQuery, (querySnapshot) => {
      const items: NewsItem[] = [];
      querySnapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as NewsItem);
      });
      // Sort items: items with newer dates or matching ID prefix
      setNewsList(items.sort((a, b) => b.id.localeCompare(a.id)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, "news");
    });

    // Listen to Gallery
    const galleryQuery = query(collection(db, "gallery"));
    const unsubGallery = onSnapshot(galleryQuery, (querySnapshot) => {
      const items: GalleryItem[] = [];
      querySnapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as GalleryItem);
      });
      setGalleryList(items.sort((a, b) => b.id.localeCompare(a.id)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, "gallery");
    });

    // Listen to Auth State
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.email === ADMIN_EMAIL) {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
      setIsAuthLoading(false);
    });

    // Scroll listener for active nav highlight
    const handleScroll = () => {
      const sections = ['home', 'about', 'news', 'gallery', 'contact'];
      const scrollPosition = window.scrollY + 200;

      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);

    return () => {
      unsubInfo();
      unsubNews();
      unsubGallery();
      unsubAuth();
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // 2. Authentication handlers
  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = result.user.email;
      if (email === ADMIN_EMAIL) {
        setIsAdmin(true);
        showStatus(`ยินดีต้อนรับผู้ดูแลระบบ: ${result.user.displayName}`, 'success');
      } else {
        setIsAdmin(false);
        showStatus(`เข้าสู่ระบบสำเร็จในฐานะผู้ใช้งานทั่วไป (${email})`, 'success');
      }
    } catch (error: any) {
      console.error("Login failed:", error);
      showStatus("เกิดข้อผิดพลาดในการเข้าสู่ระบบด้วย Google", "error");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setIsAdmin(false);
      setIsAdminPanelOpen(false);
      showStatus("ออกจากระบบเรียบร้อยแล้ว", 'success');
    } catch (error) {
      console.error("Logout failed:", error);
      showStatus("ไม่สามารถออกจากระบบได้", "error");
    }
  };

  // 3. Database mutation handlers (Admin operations)
  // Save or Update News
  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (!newsForm.title || !newsForm.content || !newsForm.image) {
      showStatus("กรุณากรอกข้อมูลข่าวสารให้ครบถ้วน", "error");
      return;
    }

    const payload = {
      title: newsForm.title,
      content: newsForm.content,
      image: newsForm.image,
      date: newsForm.date || new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' }),
    };

    try {
      if (newsForm.id) {
        // Edit Mode
        const docRef = doc(db, "news", newsForm.id);
        await updateDoc(docRef, payload);
        showStatus("แก้ไขข่าวประชาสัมพันธ์เรียบร้อยแล้ว");
      } else {
        // Create Mode
        const newId = `news-${Date.now()}`;
        await setDoc(doc(db, "news", newId), { ...payload, id: newId, createdAt: new Date() });
        showStatus("เพิ่มข่าวประชาสัมพันธ์เรียบร้อยแล้ว");
      }
      setNewsForm({ id: '', title: '', content: '', image: '', date: '' });
    } catch (error) {
      handleFirestoreError(error, newsForm.id ? OperationType.UPDATE : OperationType.CREATE, newsForm.id ? `news/${newsForm.id}` : "news");
      showStatus("ไม่สามารถบันทึกข่าวได้", "error");
    }
  };

  // Delete News
  const handleDeleteNews = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm("คุณต้องการลบข่าวประชาสัมพันธ์นี้ใช่หรือไม่?")) return;

    try {
      await deleteDoc(doc(db, "news", id));
      showStatus("ลบข่าวประชาสัมพันธ์แล้ว");
      if (selectedNews?.id === id) setSelectedNews(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `news/${id}`);
      showStatus("ไม่สามารถลบข่าวได้", "error");
    }
  };

  // Save Gallery
  const handleSaveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (!galleryForm.image || !galleryForm.caption) {
      showStatus("กรุณากรอกข้อมูลภาพกิจกรรมให้ครบถ้วน", "error");
      return;
    }

    const payload = {
      image: galleryForm.image,
      caption: galleryForm.caption,
      date: galleryForm.date || new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })
    };

    try {
      const newId = `gal-${Date.now()}`;
      await setDoc(doc(db, "gallery", newId), { ...payload, id: newId, createdAt: new Date() });
      showStatus("เพิ่มภาพกิจกรรมเรียบร้อยแล้ว");
      setGalleryForm({ id: '', image: '', caption: '', date: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "gallery");
      showStatus("ไม่สามารถเพิ่มภาพกิจกรรมได้", "error");
    }
  };

  // Delete Gallery
  const handleDeleteGallery = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm("คุณต้องการลบภาพกิจกรรมนี้ใช่หรือไม่?")) return;

    try {
      await deleteDoc(doc(db, "gallery", id));
      showStatus("ลบภาพกิจกรรมแล้ว");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
      showStatus("ไม่สามารถลบภาพกิจกรรมได้", "error");
    }
  };

  // Save School Info
  const handleSaveSchoolInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !schoolInfoForm) return;

    try {
      await setDoc(doc(db, "school_info", "general"), schoolInfoForm);
      showStatus("อัปเดตข้อมูลโรงเรียนเรียบร้อยแล้ว");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "school_info/general");
      showStatus("ไม่สามารถอัปเดตข้อมูลโรงเรียนได้", "error");
    }
  };

  // Populate news form for editing
  const handleEditNewsClick = (item: NewsItem) => {
    setNewsForm({
      id: item.id,
      title: item.title,
      content: item.content,
      image: item.image,
      date: item.date
    });
    setAdminActiveTab('news');
    setIsAdminPanelOpen(true);
  };

  // Smooth scroll helper
  const scrollToId = (id: string) => {
    setIsMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      const offset = 80; // height of sticky header
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-[#1e293b] selection:bg-[#0284c7] selection:text-white" id="home">
      
      {/* SUCCESS/ERROR NOTIFICATION BADGE */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-24 right-4 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 font-medium text-sm backdrop-blur-md border ${
              statusMessage.type === 'success' 
                ? 'bg-[#0f172a]/95 border-[#0284c7]/40 text-[#f5f5f7]' 
                : 'bg-red-950/95 border-red-500/40 text-red-100'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#0ea5e9]" />
            ) : (
              <X className="w-5 h-5 text-red-400" />
            )}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER & NAVIGATION (Sticky Navbar) */}
      <header className="sticky top-0 z-40 bg-[#0F1D36]/95 text-white border-b border-[#0ea5e9]/20 backdrop-blur-md shadow-lg transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Logo Section */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => scrollToId('home')}>
            <div className="relative p-2.5 bg-gradient-to-br from-[#0F1D36] to-[#1E3E62] rounded-full border border-[#0ea5e9]/50 shadow-md shadow-[#0ea5e9]/10 flex items-center justify-center">
              <GraduationCap className="w-8 h-8 text-[#0ea5e9]" id="school-logo-icon" />
              <div className="absolute -inset-0.5 bg-gradient-to-br from-[#0ea5e9] to-transparent rounded-full opacity-10 animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-[#0ea5e9] bg-clip-text text-transparent leading-none">
                {schoolInfo?.name || "โรงเรียนภู่วิทยา"}
              </h1>
              <span className="text-[10px] font-mono tracking-wider text-slate-300 uppercase block mt-1">
                {schoolInfo?.englishName || "Phuwittaya School"}
              </span>
            </div>
          </div>

          {/* Desktop Navigation Menu */}
          <nav className="hidden lg:flex items-center gap-1">
            {[
              { id: 'home', label: 'หน้าแรก' },
              { id: 'about', label: 'วิสัยทัศน์' },
              { id: 'news', label: 'ข่าวประชาสัมพันธ์' },
              { id: 'gallery', label: 'ภาพกิจกรรม' },
              { id: 'contact', label: 'ติดต่อเรา' },
            ].map((link) => (
              <button
                key={link.id}
                onClick={() => scrollToId(link.id)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 hover:text-[#0ea5e9] hover:bg-white/5 ${
                  activeSection === link.id ? 'text-[#0ea5e9] bg-white/5' : 'text-slate-200'
                }`}
                id={`nav-${link.id}`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Right Menu CTA */}
          <div className="hidden lg:flex items-center gap-3">
            {isAdmin && (
              <button 
                onClick={() => setIsAdminPanelOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 border border-blue-400/20 text-white shadow-md shadow-blue-950/20 transition-all cursor-pointer"
                id="btn-admin-panel"
              >
                <Settings className="w-3.5 h-3.5 animate-spin-slow" />
                <span>แผงควบคุมแอดมิน</span>
              </button>
            )}

            <button
              onClick={() => setIsInternalPortalOpen(true)}
              className="relative overflow-hidden group px-5 py-2.5 rounded-lg font-medium text-sm text-[#0F1D36] bg-gradient-to-r from-[#0ea5e9] to-[#e0f2fe] hover:from-[#38bdf8] hover:to-[#e0f2fe] border border-[#0ea5e9]/30 shadow-md shadow-[#0ea5e9]/10 transition-all cursor-pointer"
              id="btn-internal-portal"
            >
              <span className="relative z-10 flex items-center gap-1.5 font-bold">
                <Globe className="w-4 h-4 text-[#0F1D36]" />
                ระบบภายใน
              </span>
              <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity" />
            </button>
          </div>

          {/* Mobile Hamburguer Button */}
          <div className="flex items-center gap-2 lg:hidden">
            {isAdmin && (
              <button 
                onClick={() => setIsAdminPanelOpen(true)}
                className="p-2 bg-blue-600 rounded-lg text-white"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white"
              id="btn-mobile-menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>

        </div>
      </header>

      {/* MOBILE NAVIGATION DRAWER */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-[#0F1D36] border-b border-[#0ea5e9]/20 text-white shadow-xl z-30"
          >
            <div className="px-4 pt-2 pb-6 space-y-2">
              {[
                { id: 'home', label: 'หน้าแรก' },
                { id: 'about', label: 'ข้อมูลโรงเรียน & วิสัยทัศน์' },
                { id: 'news', label: 'ข่าวประชาสัมพันธ์' },
                { id: 'gallery', label: 'ภาพกิจกรรม' },
                { id: 'contact', label: 'ติดต่อเรา' },
              ].map((link) => (
                <button
                  key={link.id}
                  onClick={() => scrollToId(link.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium ${
                    activeSection === link.id ? 'bg-[#0ea5e9]/10 text-[#0ea5e9] border-l-4 border-[#0ea5e9]' : 'text-slate-200'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <div className="pt-4 border-t border-slate-700/50 flex flex-col gap-2">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsInternalPortalOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-lg font-bold text-sm bg-gradient-to-r from-[#0ea5e9] to-[#e0f2fe] text-[#0F1D36]"
                >
                  <Globe className="w-4 h-4" />
                  ระบบภายใน
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#0a1128] min-h-[85vh] flex items-center text-white" id="hero-banner">
        {/* Background Visual Assets */}
        <div className="absolute inset-0 z-0">
          <img 
            src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&q=80&w=1600" 
            alt="School Banner" 
            className="w-full h-full object-cover opacity-35 filter brightness-75 scale-105"
          />
          {/* Gradients to frame content */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F1D36] via-[#0F1D36]/90 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#fcfdfd] to-transparent" />
          <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-[#0ea5e9] opacity-10 filter blur-3xl" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32 grid lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-8 space-y-6 text-left">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/15 backdrop-blur-md text-xs font-semibold text-[#0ea5e9]"
            >
              <Award className="w-4 h-4 text-[#0ea5e9]" />
              สถาบันการศึกษาชั้นนำระดับมาตรฐานสากล
            </motion.div>

            <motion.h2 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight"
            >
              ก้าวสู่อนาคตที่สดใส <br />
              ณ <span className="bg-gradient-to-r from-[#0ea5e9] via-[#e0f2fe] to-[#0ea5e9] bg-clip-text text-transparent">{schoolInfo?.name || "โรงเรียนภู่วิทยา"}</span>
            </motion.h2>

            <motion.p 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-base sm:text-lg text-slate-200 max-w-2xl font-light leading-relaxed"
            >
              {schoolInfo?.vision || "มุ่งมั่นพัฒนาวิชาการ ก้าวทันเทคโนโลยียุคดิจิทัล สร้างสรรค์นวัตกรรม คุณธรรมนำปัญญา สู่สากล"}
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.45 }}
              className="flex flex-wrap gap-4 pt-4"
            >
              <button 
                onClick={() => scrollToId('contact')}
                className="px-8 py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#0ea5e9] to-[#38bdf8] text-[#0F1D36] hover:scale-[1.02] shadow-xl shadow-[#0ea5e9]/15 transition-all flex items-center gap-2 cursor-pointer"
                id="hero-btn-apply"
              >
                <span>สมัครเรียน / ติดต่อสอบถาม</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              
              <button 
                onClick={() => scrollToId('about')}
                className="px-8 py-3.5 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/15 border border-white/10 hover:border-white/20 backdrop-blur-md text-white transition-all cursor-pointer"
                id="hero-btn-vision"
              >
                ทำความรู้จักโรงเรียน
              </button>
            </motion.div>
          </div>

          {/* Quick Info / Stats Dashboard Panel */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="lg:col-span-4 bg-white/10 border border-white/10 backdrop-blur-md rounded-2xl p-6 shadow-2xl space-y-4 text-left"
            id="quick-stat-widget"
          >
            <h3 className="text-[#0ea5e9] font-semibold text-sm uppercase tracking-wider border-b border-white/10 pb-2 flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              ข้อมูลทั่วไปเด่นๆ
            </h3>
            <div className="grid grid-cols-2 gap-4 text-white">
              <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                <span className="text-2xl font-bold block text-[#0ea5e9]">100%</span>
                <span className="text-xs text-slate-300">ความสำเร็จสอบติด ปริญญาตรี</span>
              </div>
              <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                <span className="text-2xl font-bold block text-[#0ea5e9]">80+</span>
                <span className="text-xs text-slate-300">ปี ประสบการณ์บริหารการสอน</span>
              </div>
              <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                <span className="text-2xl font-bold block text-[#0ea5e9]">1:15</span>
                <span className="text-xs text-slate-300">อัตราส่วน ครูต่อนักเรียน</span>
              </div>
              <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                <span className="text-2xl font-bold block text-[#0ea5e9]">30+</span>
                <span className="text-xs text-slate-300">ห้องแล็บ ปฏิบัติการวิทยาศาสตร์</span>
              </div>
            </div>
          </motion.div>

        </div>
      </section>

      {/* ABOUT US & DIRECTOR VISION SECTION */}
      <section className="py-24 bg-[#FCFDFD] relative overflow-hidden" id="about">
        <div className="absolute inset-y-0 left-0 w-1/3 bg-slate-50/50 -z-10" />
        <div className="absolute top-1/2 right-0 w-72 h-72 rounded-full bg-[#0ea5e9]/5 filter blur-3xl -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-[#0ea5e9] font-bold text-sm uppercase tracking-widest block">ABOUT THE SCHOOL</span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#0F1D36] tracking-tight">
              สารจากผู้อำนวยการ และ ข้อมูลโรงเรียน
            </h2>
            <div className="w-20 h-1 bg-[#0ea5e9] mx-auto rounded-full" />
          </div>

          <div className="grid lg:grid-cols-12 gap-12 items-center">
            
            {/* Director Information Card */}
            <div className="lg:col-span-5" id="director-profile-card">
              <div className="relative group max-w-sm mx-auto">
                {/* Visual decorations for portrait frame */}
                <div className="absolute -inset-3 rounded-2xl bg-gradient-to-tr from-[#0ea5e9] to-[#0F1D36] opacity-10 filter blur-lg group-hover:opacity-15 transition-all" />
                <div className="absolute inset-0 rounded-2xl border-2 border-[#0ea5e9] translate-x-4 translate-y-4 -z-10 transition-transform group-hover:translate-x-3 group-hover:translate-y-3" />
                
                <div className="relative rounded-2xl overflow-hidden bg-white shadow-2xl border border-slate-100 p-4">
                  <div className="relative h-96 w-full rounded-xl overflow-hidden bg-slate-100">
                    <img 
                      src={schoolInfo?.directorImage || "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=400"} 
                      alt={schoolInfo?.directorName} 
                      className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 text-white">
                      <h4 className="font-bold text-lg">{schoolInfo?.directorName || "ดร.สมศักดิ์ รุ่งเรืองวิริยะ"}</h4>
                      <p className="text-xs text-[#0ea5e9] font-medium tracking-wide mt-1">ผู้อำนวยการโรงเรียน</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* General Description and Vision text */}
            <div className="lg:col-span-7 space-y-8 text-left" id="school-general-details">
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-[#0F1D36] flex items-center gap-2">
                  <Award className="w-6 h-6 text-[#0ea5e9]" />
                  วิสัยทัศน์ผู้บริหาร
                </h3>
                <p className="text-slate-600 italic text-base leading-relaxed pl-4 border-l-4 border-[#0ea5e9]">
                  "{schoolInfo?.directorMessage || "การศึกษาในศตวรรษที่ 21 ไม่ใช่เพียงแค่การจดจำตำรา แต่คือการบ่มเพาะทักษะการคิดวิเคราะห์ ความคิดสร้างสรรค์ และการปรับตัวให้เข้ากับเทคโนโลยีที่ก้าวหน้าไปอย่างรวดเร็ว โรงเรียนภู่วิทยาพร้อมสนับสนุนเด็กไทยทุกคนสู่ความเป็นเลิศในระดับสากล"}"
                </p>
              </div>

              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-[#0F1D36] flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-[#0F1D36]" />
                  ประวัติโรงเรียนโดยสังเขป
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed font-light">
                  {schoolInfo?.history || "โรงเรียนภู่วิทยา ก่อตั้งขึ้นเพื่อเป็นสถาบันการศึกษาต้นแบบในด้านการบูรณาการเทคโนโลยีและความรู้ที่ทันสมัย มุ่งเน้นการพัฒนารอบด้านของผู้เรียน ทั้งในด้านวิชาการ ทักษะชีวิต และคุณธรรมจริยธรรม ปัจจุบันเปิดสอนในระดับมัธยมศึกษาตอนต้นและตอนปลาย มีคณาจารย์ผู้ทรงคุณวุฒิและอุปกรณ์การเรียนการสอนระดับมาตรฐานสากล"}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-4">
                <div className="flex gap-3 items-start p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-[#0F1D36]">ห้องปฏิบัติการคุณภาพสูง</h4>
                    <p className="text-xs text-slate-500 mt-0.5">ครบครันเครื่องมือวิทยาศาสตร์ เคมี ฟิสิกส์ คอมพิวเตอร์</p>
                  </div>
                </div>
                <div className="flex gap-3 items-start p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-[#0F1D36]">หลักสูตรสองภาษา (EP)</h4>
                    <p className="text-xs text-slate-500 mt-0.5">เรียนรู้อย่างเป็นสากล สอนโดยอาจารย์เจ้าของภาษา</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* PR NEWS & ARTICLES SECTION */}
      <section className="py-24 bg-[#F4F6F9] relative border-y border-slate-100" id="news">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
            <div className="text-left space-y-3">
              <span className="text-[#0ea5e9] font-bold text-sm uppercase tracking-widest block">UPDATES & PR NEWS</span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[#0F1D36] tracking-tight">
                ข่าวสารและกิจกรรมประชาสัมพันธ์
              </h2>
              <div className="w-20 h-1 bg-[#0ea5e9] rounded-full" />
            </div>

            {isAdmin && (
              <button 
                onClick={() => {
                  setNewsForm({ id: '', title: '', content: '', image: '', date: '' });
                  setAdminActiveTab('news');
                  setIsAdminPanelOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-bold text-xs shadow-md shadow-blue-950/20 transition-all cursor-pointer"
                id="btn-add-news-section"
              >
                <Plus className="w-4 h-4" />
                เขียนข่าวประชาสัมพันธ์ใหม่
              </button>
            )}
          </div>

          {/* News Card Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8" id="news-grid">
            {newsList.map((item) => (
              <article 
                key={item.id}
                className="group flex flex-col bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-1 transition-all border border-slate-100 relative"
                id={`news-card-${item.id}`}
              >
                {/* Admin Quick Action Bar */}
                {isAdmin && (
                  <div className="absolute top-3 right-3 z-10 flex gap-1.5">
                    <button 
                      onClick={() => handleEditNewsClick(item)}
                      className="p-2 bg-white/90 hover:bg-white text-slate-700 rounded-lg shadow-md hover:scale-105 transition-all cursor-pointer"
                    >
                      <Edit className="w-4 h-4 text-blue-600" />
                    </button>
                    <button 
                      onClick={() => handleDeleteNews(item.id)}
                      className="p-2 bg-white/90 hover:bg-white text-red-600 rounded-lg shadow-md hover:scale-105 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                )}

                <div className="relative h-56 w-full overflow-hidden bg-slate-100">
                  <img 
                    src={item.image} 
                    alt={item.title} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-3 left-3 px-3 py-1 bg-[#0F1D36]/80 text-[#0ea5e9] text-xs font-semibold rounded-full border border-[#0ea5e9]/30 backdrop-blur-md flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{item.date}</span>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between text-left">
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg text-[#0F1D36] line-clamp-2 leading-snug group-hover:text-[#0ea5e9] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-slate-500 text-xs leading-relaxed line-clamp-3 font-light">
                      {item.content}
                    </p>
                  </div>

                  <button 
                    onClick={() => setSelectedNews(item)}
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#0F1D36] hover:text-[#0ea5e9] transition-colors group/btn cursor-pointer"
                  >
                    <span>อ่านเพิ่มเติม</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
                  </button>
                </div>
              </article>
            ))}

            {newsList.length === 0 && (
              <div className="col-span-full py-16 text-center text-slate-400 font-light bg-white rounded-2xl border border-slate-100">
                <Lock className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <p>กำลังเชื่อมต่อฐานข้อมูล หรือยังไม่มีข่าวประชาสัมพันธ์ในขณะนี้...</p>
              </div>
            )}
          </div>

        </div>
      </section>

      {/* ACTIVITY GALLERY SECTION */}
      <section className="py-24 bg-[#FCFDFD]" id="gallery">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
            <div className="text-left space-y-3">
              <span className="text-[#0ea5e9] font-bold text-sm uppercase tracking-widest block">ACTIVITY PORTFOLIO</span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[#0F1D36] tracking-tight">
                ภาพบรรยากาศและกิจกรรมในโรงเรียน
              </h2>
              <div className="w-20 h-1 bg-[#0ea5e9] rounded-full" />
            </div>

            {isAdmin && (
              <button 
                onClick={() => {
                  setGalleryForm({ id: '', image: '', caption: '', date: '' });
                  setAdminActiveTab('gallery');
                  setIsAdminPanelOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-bold text-xs shadow-md shadow-blue-950/20 transition-all cursor-pointer"
                id="btn-add-gallery-section"
              >
                <Plus className="w-4 h-4" />
                เพิ่มภาพกิจกรรมใหม่
              </button>
            )}
          </div>

          {/* Activity Gallery Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" id="gallery-grid">
            {galleryList.map((item) => (
              <div 
                key={item.id}
                className="group relative h-72 rounded-2xl overflow-hidden shadow-md border border-slate-100 cursor-pointer"
                onClick={() => setLightboxImage(item.image)}
                id={`gallery-item-${item.id}`}
              >
                <img 
                  src={item.image} 
                  alt={item.caption} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                
                {/* Visual Cover Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-left" />

                {/* Cover Content */}
                <div className="absolute inset-x-0 bottom-0 p-5 text-white transform translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 text-left">
                  <span className="inline-block text-[10px] font-semibold text-[#0ea5e9] bg-[#0ea5e9]/10 px-2 py-0.5 rounded-full border border-[#0ea5e9]/20 mb-2">
                    {item.date}
                  </span>
                  <p className="text-sm font-bold leading-snug line-clamp-2">
                    {item.caption}
                  </p>
                </div>

                {/* Quick actions for admins directly on overlay */}
                {isAdmin && (
                  <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGallery(item.id);
                      }}
                      className="p-2 bg-red-600 text-white rounded-lg shadow-md hover:scale-105 hover:bg-red-500 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {galleryList.length === 0 && (
              <div className="col-span-full py-16 text-center text-slate-400 font-light bg-slate-50 rounded-2xl border border-slate-100">
                <ImageIcon className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <p>กำลังเชื่อมต่อข้อมูลภาพกิจกรรม...</p>
              </div>
            )}
          </div>

        </div>
      </section>

      {/* FOOTER & LOCATION INFO SECTION */}
      <footer className="bg-[#0F1D36] text-white pt-20 pb-10 border-t border-[#0ea5e9]/30" id="contact">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-16 border-b border-white/10">
          
          {/* Column 1: School Bio */}
          <div className="lg:col-span-4 space-y-5 text-left">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-full border border-[#0ea5e9]/40 flex items-center justify-center">
                <GraduationCap className="w-8 h-8 text-[#0ea5e9]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">{schoolInfo?.name || "โรงเรียนภู่วิทยา"}</h3>
                <span className="text-[10px] text-slate-300 font-mono tracking-wider block">{schoolInfo?.englishName || "PHUWITTAYA SCHOOL"}</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 font-light leading-relaxed">
              มุ่งสร้างนวัตกรและเยาวชนที่มีคุณธรรมเพื่อขับเคลื่อนสังคมในยุคดิจิทัล ด้วยคณาจารย์มืออาชีพและห้องเรียนมาตรฐานสากล
            </p>
            <div className="flex gap-3 pt-2">
              {schoolInfo?.socialFb && (
                <a href={schoolInfo.socialFb} target="_blank" rel="noreferrer" className="p-2.5 bg-white/5 hover:bg-[#0ea5e9] hover:text-[#0F1D36] rounded-xl transition-all border border-white/5">
                  <Facebook className="w-4 h-4" />
                </a>
              )}
              {schoolInfo?.socialYoutube && (
                <a href={schoolInfo.socialYoutube} target="_blank" rel="noreferrer" className="p-2.5 bg-white/5 hover:bg-[#0ea5e9] hover:text-[#0F1D36] rounded-xl transition-all border border-white/5">
                  <Youtube className="w-4 h-4" />
                </a>
              )}
              {schoolInfo?.socialLine && (
                <a href={schoolInfo.socialLine} target="_blank" rel="noreferrer" className="p-2.5 bg-white/5 hover:bg-[#0ea5e9] hover:text-[#0F1D36] rounded-xl transition-all border border-white/5 flex items-center justify-center font-bold text-[10px]">
                  LINE
                </a>
              )}
            </div>
          </div>

          {/* Column 2: Contact Info Details */}
          <div className="lg:col-span-4 space-y-5 text-left" id="footer-contact-details">
            <h4 className="text-sm font-bold text-[#0ea5e9] uppercase tracking-wider pb-2 border-b border-white/5">
              ข้อมูลการติดต่อ
            </h4>
            <ul className="space-y-4 text-xs font-light text-slate-300">
              <li className="flex gap-3 items-start">
                <MapPin className="w-5 h-5 text-[#0ea5e9] shrink-0" />
                <span>{schoolInfo?.address || "123 ถนนเทคโนโลยีพัฒนา แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400"}</span>
              </li>
              <li className="flex gap-3 items-center">
                <Phone className="w-4 h-4 text-[#0ea5e9] shrink-0" />
                <span>โทรศัพท์: {schoolInfo?.phone || "02-123-4567"}</span>
              </li>
              <li className="flex gap-3 items-center">
                <Mail className="w-4 h-4 text-[#0ea5e9] shrink-0" />
                <span>อีเมล: {schoolInfo?.email || "info@innovation.ac.th"}</span>
              </li>
            </ul>
          </div>

          {/* Column 3: Embedded Google Map */}
          <div className="lg:col-span-4 space-y-4 text-left" id="footer-location-map">
            <h4 className="text-sm font-bold text-[#0ea5e9] uppercase tracking-wider pb-2 border-b border-white/5">
              แผนที่ตั้งโรงเรียน
            </h4>
            <div className="w-full h-44 rounded-xl overflow-hidden border border-white/10 shadow-lg">
              <iframe
                title="Google Map Location"
                src={schoolInfo?.mapEmbedUrl || "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3875.143831825754!2d100.56111451527393!3d13.77196020059524!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30e29e927c34d31d%3A0x6b7cf4b64f33b9cf!2sUniversity%20of%20the%20Thai%20Chamber%20of%20Commerce!5e0!3m2!1sen!2sth!4v1650000000000!5m2!1sen!2sth"}
                className="w-full h-full border-0"
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>

        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] font-light text-slate-400">
            © {new Date().getFullYear()} {schoolInfo?.name || "โรงเรียนภู่วิทยา"}. สงวนลิขสิทธิ์.
          </p>
          <div className="flex gap-4">
            <button 
              onClick={() => {
                setIsInternalPortalOpen(true);
              }}
              className="text-[11px] font-medium text-slate-400 hover:text-[#0ea5e9] transition-all cursor-pointer"
            >
              ล็อกอินสำหรับแอดมิน
            </button>
          </div>
        </div>
      </footer>

      {/* FULL NEWS DETAILS MODAL */}
      <AnimatePresence>
        {selectedNews && (
          <div className="fixed inset-0 z-50 overflow-y-auto" id="news-details-modal">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedNews(null)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <div className="flex min-h-full items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-4xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col md:flex-row text-left"
              >
                <button 
                  onClick={() => setSelectedNews(null)}
                  className="absolute top-4 right-4 z-10 p-2.5 bg-[#0F1D36]/80 text-[#0ea5e9] hover:bg-[#0f172a] hover:text-white rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Left block cover */}
                <div className="md:w-1/2 h-64 md:h-auto relative bg-slate-100">
                  <img 
                    src={selectedNews.image} 
                    alt={selectedNews.title} 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-4 left-4 px-3.5 py-1.5 bg-[#0F1D36]/80 text-[#0ea5e9] font-semibold text-xs rounded-full border border-[#0ea5e9]/30 flex items-center gap-1.5 backdrop-blur-sm">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{selectedNews.date}</span>
                  </div>
                </div>

                {/* Right content detail */}
                <div className="md:w-1/2 p-8 md:p-10 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
                  <div className="space-y-6">
                    <h3 className="text-xl md:text-2xl font-bold text-[#0F1D36] tracking-tight leading-snug">
                      {selectedNews.title}
                    </h3>
                    <p className="text-sm font-light text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {selectedNews.content}
                    </p>
                  </div>
                  
                  <div className="pt-8 border-t border-slate-100 mt-6 flex justify-between items-center text-xs font-mono text-slate-400">
                    <span>ID: {selectedNews.id}</span>
                    <span>โรงเรียนภู่วิทยา</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* GALLERY LIGHTBOX MODAL */}
      <AnimatePresence>
        {lightboxImage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm" id="lightbox-modal">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxImage(null)}
              className="absolute inset-0 cursor-zoom-out"
            />
            
            <button 
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 z-10 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="relative max-w-5xl max-h-[90vh] z-10 rounded-2xl overflow-hidden border border-white/10"
            >
              <img 
                src={lightboxImage} 
                alt="Enlarged gallery activity" 
                className="max-w-full max-h-[85vh] object-contain mx-auto"
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* INTERNAL SYSTEMS & LOGIN PORTAL MODAL */}
      <AnimatePresence>
        {isInternalPortalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto" id="internal-portal-modal">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsInternalPortalOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            <div className="flex min-h-full items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-2xl bg-[#0F1D36] text-white rounded-3xl overflow-hidden shadow-2xl border border-[#0ea5e9]/30 p-8 md:p-10 text-left"
              >
                <button 
                  onClick={() => setIsInternalPortalOpen(false)}
                  className="absolute top-4 right-4 p-2 bg-white/5 hover:bg-white/10 text-[#0ea5e9] rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Modal Title */}
                <div className="space-y-2 mb-8">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#0ea5e9]/10 text-[#0ea5e9] text-xs rounded-full border border-[#0ea5e9]/20">
                    <Globe className="w-3.5 h-3.5" />
                    School Hub Portal
                  </div>
                  <h3 className="text-2xl font-bold tracking-tight">
                    ระบบงานสารสนเทศภายในโรงเรียน
                  </h3>
                  <p className="text-xs text-slate-300 font-light">
                    กรุณาคลิกเลือกแอปพลิเคชันหรือระบบภายในที่ท่านต้องการ เพื่อดำเนินการเชื่อมต่อระบบภายนอก
                  </p>
                </div>

                {/* Options list */}
                <div className="grid sm:grid-cols-2 gap-4 mb-8">
                  
                  {/* Option 1: SGS (MOCK) */}
                  <div className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all flex items-start gap-3 group">
                    <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 group-hover:scale-105 transition-transform">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                        ระบบ SGS (ประเมินผลการเรียน)
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">ระบบคะแนนและผลการเรียนออนไลน์สำหรับนักเรียนและผู้ปกครอง</p>
                    </div>
                  </div>

                  {/* Option 2: Google Classroom (MOCK) */}
                  <div className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all flex items-start gap-3 group">
                    <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 group-hover:scale-105 transition-transform">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                        ระบบเรียนรู้ Classroom
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">เชื่อมต่อห้องเรียนออนไลน์ ส่งการบ้าน และเช็กใบงานรายวิชา</p>
                    </div>
                  </div>

                  {/* Option 3: Registration portal (MOCK) */}
                  <div className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all flex items-start gap-3 group">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 group-hover:scale-105 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                        ระบบสมัครเรียนและทะเบียน
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">ยื่นหลักฐาน รับสมัครนักเรียนใหม่ และแก้ไขประวัติระเบียนข้อมูล</p>
                    </div>
                  </div>

                  {/* Option 4: Administration Console */}
                  <div 
                    onClick={() => {
                      if (isAdmin) {
                        setIsInternalPortalOpen(false);
                        setIsAdminPanelOpen(true);
                      }
                    }}
                    className={`p-4 rounded-xl border transition-all flex items-start gap-3 ${
                      isAdmin 
                        ? 'bg-[#0ea5e9]/10 hover:bg-[#0ea5e9]/15 border-[#0ea5e9]/30 hover:border-[#0ea5e9]/50 cursor-pointer group' 
                        : 'bg-white/5 border-white/5 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-[#0ea5e9]/10 text-[#0ea5e9] group-hover:scale-105 transition-transform">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#0ea5e9] flex items-center gap-1.5">
                        แผงควบคุมระบบแอดมิน
                        {isAdmin && <ChevronRight className="w-3.5 h-3.5 text-[#0ea5e9]" />}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">เฉพาะผู้ดูแลระบบหลักในการแก้ไข ปรับปรุง ข้อมูลและเนื้อหาบนเว็บไซต์</p>
                    </div>
                  </div>

                </div>

                {/* Gmail Login Portal for Administating */}
                <div className="pt-6 border-t border-white/10 text-center">
                  {isAuthLoading ? (
                    <div className="text-xs text-slate-400">กำลังตรวจสอบสถานะเข้าสู่ระบบ...</div>
                  ) : user ? (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/5 rounded-2xl p-4 border border-white/5">
                      <div className="flex items-center gap-3 text-left">
                        {user.photoURL ? (
                          <img 
                            src={user.photoURL} 
                            alt="avatar" 
                            className="w-10 h-10 rounded-full border border-[#0ea5e9]"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="p-2.5 bg-[#0ea5e9]/10 rounded-full text-[#0ea5e9]">
                            <UserIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                            {user.displayName}
                            {isAdmin && <span className="px-2 py-0.5 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 text-[9px] font-bold">แอดมินระบบ</span>}
                          </p>
                          <p className="text-xs text-slate-400 font-light">{user.email}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {isAdmin && (
                          <button 
                            onClick={() => {
                              setIsInternalPortalOpen(false);
                              setIsAdminPanelOpen(true);
                            }}
                            className="px-4 py-2 bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#0F1D36] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Settings className="w-3.5 h-3.5" />
                            <span>แก้ไขเว็บ</span>
                          </button>
                        )}
                        <button 
                          onClick={handleLogout}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all border border-slate-700 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>ล็อกเอาต์</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-300">
                        เป็นบุคลากรของโรงเรียนใช่หรือไม่? เข้าสู่ระบบด้วย Gmail เพื่อจัดการฐานข้อมูลเว็บไซต์
                      </p>
                      
                      <button 
                        onClick={handleLogin}
                        className="mx-auto flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-sm shadow-xl transition-all hover:scale-[1.01] cursor-pointer"
                        id="btn-google-sign-in"
                      >
                        {/* Custom Google Vector Icon */}
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path
                            fill="#EA4335"
                            d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.866-3.577-7.866-8s3.536-8 7.866-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 5.98 1 1 5.98 1 12.2s4.98 11.2 11.24 11.2c6.536 0 10.88-4.6 10.88-11.076 0-.745-.08-1.316-.176-1.884H12.24z"
                          />
                        </svg>
                        <span>เข้าสู่ระบบด้วย Google Account (Gmail)</span>
                      </button>
                      
                      <p className="text-[10px] text-slate-500 font-light">
                        หมายเหตุ: สิทธิ์แอดมินในการแก้ไขแบบเรียลไทม์จำกัดเฉพาะแอดมินที่ได้ตั้งค่าไว้ล่วงหน้า
                      </p>
                    </div>
                  )}
                </div>

              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN CONTROL PANEL MODAL (CRUD OPERATIONS) */}
      <AnimatePresence>
        {isAdminPanelOpen && isAdmin && (
          <div className="fixed inset-0 z-50 overflow-y-auto" id="admin-control-panel-modal">
            {/* Backdrop */}
            <div 
              onClick={() => setIsAdminPanelOpen(false)}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            <div className="flex min-h-full items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-4xl bg-white text-slate-800 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 p-6 md:p-8 text-left z-10"
              >
                <button 
                  onClick={() => setIsAdminPanelOpen(false)}
                  className="absolute top-4 right-4 p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Heading */}
                <div className="flex items-center gap-3 border-b border-slate-100 pb-5 mb-6">
                  <div className="p-2.5 bg-blue-100 text-blue-700 rounded-2xl flex items-center justify-center shadow-inner">
                    <Settings className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl md:text-2xl font-bold text-[#0F1D36] tracking-tight">
                      แผงสารสนเทศผู้ดูแลระบบ (Admin Workspace)
                    </h3>
                    <p className="text-xs text-slate-500 font-light mt-0.5">
                      จัดการฐานข้อมูล ประชาสัมพันธ์ข่าวสาร และปรับแต่งข้อมูลทั่วไปของสถาบัน
                    </p>
                  </div>
                </div>

                {/* Dashboard Tabs Toggle */}
                <div className="flex border-b border-slate-100 mb-6 gap-2">
                  {[
                    { id: 'news', label: 'จัดการข่าวสาร', count: newsList.length },
                    { id: 'gallery', label: 'จัดการภาพกิจกรรม', count: galleryList.length },
                    { id: 'info', label: 'ข้อมูลโรงเรียนทั่วไป', count: null },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setAdminActiveTab(tab.id as any)}
                      className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all cursor-pointer border-b-2 ${
                        adminActiveTab === tab.id 
                          ? 'border-[#0ea5e9] text-[#0F1D36] bg-[#0ea5e9]/5' 
                          : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                      {tab.count !== null && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[9px] bg-slate-100 text-slate-600 rounded-full font-bold">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Tab 1 Content: Manage News Forms */}
                {adminActiveTab === 'news' && (
                  <div className="grid md:grid-cols-12 gap-8">
                    
                    {/* Add/Edit News Form */}
                    <form onSubmit={handleSaveNews} className="md:col-span-6 space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                      <h4 className="font-bold text-sm text-[#0F1D36] border-b border-slate-200/60 pb-2 flex items-center justify-between">
                        <span>{newsForm.id ? "✍️ แก้ไขข่าวสารประชาสัมพันธ์" : "➕ เพิ่มข่าวสารประชาสัมพันธ์"}</span>
                        {newsForm.id && (
                          <button 
                            type="button"
                            onClick={() => setNewsForm({ id: '', title: '', content: '', image: '', date: '' })}
                            className="text-[10px] text-indigo-600 font-bold hover:underline"
                          >
                            ยกเลิกโหมดแก้ไข
                          </button>
                        )}
                      </h4>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">หัวข้อข่าวประชาสัมพันธ์</label>
                        <input 
                          type="text" 
                          value={newsForm.title}
                          onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                          placeholder="เช่น พิธีเปิดอาคารปฐมนิเทศใหม่..."
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] focus:ring-1 focus:ring-[#0ea5e9] bg-white transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">วันที่เผยแพร่ข่าวสาร (หรือปล่อยว่างเป็นวันนี้)</label>
                        <input 
                          type="text" 
                          value={newsForm.date}
                          onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })}
                          placeholder="เช่น 3 กรกฎาคม 2026"
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">URL รูปภาพหน้าปกข่าว (Unsplash หรือลิงก์ภายนอก)</label>
                        <input 
                          type="text" 
                          value={newsForm.image}
                          onChange={(e) => setNewsForm({ ...newsForm, image: e.target.value })}
                          placeholder="https://images.unsplash.com/..."
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">เนื้อหาข่าว / รายละเอียดโดยละเอียด</label>
                        <textarea 
                          rows={4}
                          value={newsForm.content}
                          onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
                          placeholder="พิมพ์รายละเอียดกิจกรรม ลำดับพิธี หรือข้อมูลข่าวสารทั้งหมดที่นี่..."
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white resize-none"
                        />
                      </div>

                      <button 
                        type="submit"
                        className="w-full py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-emerald-950/10 cursor-pointer"
                      >
                        {newsForm.id ? "บันทึกการแก้ไขข้อมูล" : "สร้างและเผยแพร่ข่าวสาร"}
                      </button>
                    </form>

                    {/* Simple list of news for fast deletion */}
                    <div className="md:col-span-6 space-y-3">
                      <h4 className="font-bold text-sm text-[#0F1D36] border-b border-slate-100 pb-2">รายการข่าวทั้งหมดที่เปิดแสดง</h4>
                      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2">
                        {newsList.map((item) => (
                          <div key={item.id} className="p-3 bg-white border border-slate-100 rounded-xl flex items-center justify-between gap-4 hover:bg-slate-50 transition-all">
                            <div className="flex items-center gap-3 min-w-0">
                              <img src={item.image} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-100" referrerPolicy="no-referrer" />
                              <div className="min-w-0 text-left">
                                <h5 className="text-xs font-bold text-[#0F1D36] truncate">{item.title}</h5>
                                <span className="text-[10px] text-slate-400 block mt-0.5">{item.date}</span>
                              </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button 
                                onClick={() => setNewsForm({ id: item.id, title: item.title, content: item.content, image: item.image, date: item.date })}
                                className="p-1.5 hover:bg-slate-100 rounded text-blue-600 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDeleteNews(item.id)}
                                className="p-1.5 hover:bg-slate-100 rounded text-red-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                )}

                {/* Tab 2 Content: Manage Gallery Forms */}
                {adminActiveTab === 'gallery' && (
                  <div className="grid md:grid-cols-12 gap-8">
                    
                    {/* Add Gallery Form */}
                    <form onSubmit={handleSaveGallery} className="md:col-span-6 space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                      <h4 className="font-bold text-sm text-[#0F1D36] border-b border-slate-200/60 pb-2">
                        ➕ เพิ่มรูปภาพกิจกรรมแกลเลอรี
                      </h4>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">คำอธิบายภาพกิจกรรม (Caption)</label>
                        <input 
                          type="text" 
                          value={galleryForm.caption}
                          onChange={(e) => setGalleryForm({ ...galleryForm, caption: e.target.value })}
                          placeholder="เช่น คณะอาจารย์ร่วมงานอบรมครูดิจิทัล..."
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">วันที่จัดกิจกรรม (หรือปล่อยว่างเป็นวันนี้)</label>
                        <input 
                          type="text" 
                          value={galleryForm.date}
                          onChange={(e) => setGalleryForm({ ...galleryForm, date: e.target.value })}
                          placeholder="เช่น 10 มิถุนายน 2026"
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">URL รูปภาพกิจกรรม (Unsplash หรือลิงก์อื่น)</label>
                        <input 
                          type="text" 
                          value={galleryForm.image}
                          onChange={(e) => setGalleryForm({ ...galleryForm, image: e.target.value })}
                          placeholder="https://images.unsplash.com/..."
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono"
                        />
                      </div>

                      <button 
                        type="submit"
                        className="w-full py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-emerald-950/10 cursor-pointer"
                      >
                        อัปโหลดและเปิดแสดงในแกลเลอรี
                      </button>
                    </form>

                    {/* Simple list of gallery for easy deletion */}
                    <div className="md:col-span-6 space-y-3">
                      <h4 className="font-bold text-sm text-[#0F1D36] border-b border-slate-100 pb-2">คลังภาพกิจกรรมทั้งหมด</h4>
                      <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-2">
                        {galleryList.map((item) => (
                          <div key={item.id} className="relative group rounded-xl overflow-hidden h-28 border border-slate-100 shadow-sm">
                            <img src={item.image} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <button 
                                onClick={() => handleDeleteGallery(item.id)}
                                className="p-2 bg-red-600 text-white rounded-lg shadow-md hover:scale-105 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="absolute bottom-0 inset-x-0 bg-slate-950/80 p-1.5 text-left truncate text-[10px] text-white">
                              {item.caption}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                )}

                {/* Tab 3 Content: General Info Form */}
                {adminActiveTab === 'info' && schoolInfoForm && (
                  <form onSubmit={handleSaveSchoolInfo} className="space-y-5 max-h-[500px] overflow-y-auto pr-2">
                    <div className="grid sm:grid-cols-2 gap-4">
                      
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">ชื่อโรงเรียน (ภาษาไทย)</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.name}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, name: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-bold"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">ชื่อโรงเรียน (ภาษาอังกฤษ)</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.englishName}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, englishName: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">วิสัยทัศน์โรงเรียน (Vision)</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.vision}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, vision: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">ประวัติความเป็นมาของสถาบัน</label>
                        <textarea 
                          rows={3}
                          value={schoolInfoForm.history}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, history: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white resize-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">ชื่อผู้อำนวยการ</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.directorName}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, directorName: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">URL รูปภาพผู้อำนวยการ</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.directorImage}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, directorImage: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">สาส์น/คำนิยามจากผู้อำนวยการ</label>
                        <textarea 
                          rows={2}
                          value={schoolInfoForm.directorMessage}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, directorMessage: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white resize-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">เบอร์โทรศัพท์ติดต่อ</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.phone}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, phone: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">อีเมลติดต่อสถาบัน</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.email}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, email: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">ที่อยู่โรงเรียนทั้งหมด</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.address}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, address: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-bold text-slate-600 uppercase">URL แผนที่ฝัง Google Map Iframe (src="..." เท่านั้น)</label>
                        <input 
                          type="text" 
                          value={schoolInfoForm.mapEmbedUrl}
                          onChange={(e) => setSchoolInfoForm({ ...schoolInfoForm, mapEmbedUrl: e.target.value })}
                          className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0ea5e9] bg-white font-mono text-slate-500"
                        />
                      </div>

                    </div>

                    <button 
                      type="submit"
                      className="w-full py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-emerald-950/10 cursor-pointer"
                    >
                      💾 บันทึกและปรับปรุงข้อมูลโครงสร้างทั่วไป
                    </button>
                  </form>
                )}

              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
