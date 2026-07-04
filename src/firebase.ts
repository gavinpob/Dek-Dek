import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, writeBatch } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { NewsItem, GalleryItem, SchoolInfo } from './types';
import { handleFirestoreError, OperationType } from './firestore-error';

const firebaseConfig = {
  apiKey: "AIzaSyAhULMXTLOyY14EtIsFfBoQxo6BH_lYSc4",
  authDomain: "modern-spirit-x5w43.firebaseapp.com",
  projectId: "modern-spirit-x5w43",
  storageBucket: "modern-spirit-x5w43.firebasestorage.app",
  messagingSenderId: "937981894996",
  appId: "1:937981894996:web:c241925e8c35031ae9e8c1"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Use custom Firestore Database ID specified in firebase-applet-config.json
export const db = getFirestore(app, "ai-studio-schoolprwebsite-b0213587-c375-458a-8aed-25bb510c757a");
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Define Admin email
export const ADMIN_EMAIL = "gavinpob@gmail.com";

// Default school info
export const defaultSchoolInfo: SchoolInfo = {
  name: "โรงเรียนภู่วิทยา",
  englishName: "Phuwittaya School",
  vision: "มุ่งมั่นพัฒนาวิชาการ ก้าวทันเทคโนโลยียุคดิจิทัล สร้างสรรค์นวัตกรรม คุณธรรมนำปัญญา สู่สากล",
  history: "โรงเรียนภู่วิทยา ก่อตั้งขึ้นเพื่อเป็นสถาบันการศึกษาต้นแบบในด้านการบูรณาการเทคโนโลยีและความรู้ที่ทันสมัย มุ่งเน้นการพัฒนารอบด้านของผู้เรียน ทั้งในด้านวิชาการ ทักษะชีวิต และคุณธรรมจริยธรรม ปัจจุบันเปิดสอนในระดับมัธยมศึกษาตอนต้นและตอนปลาย มีคณาจารย์ผู้ทรงคุณวุฒิและอุปกรณ์การเรียนการสอนระดับมาตรฐานสากล",
  phone: "02-123-4567",
  email: "info@phuwittaya.ac.th",
  address: "123 ถนนเทคโนโลยีพัฒนา แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400",
  directorName: "ดร.สมศักดิ์ รุ่งเรืองวิริยะ",
  directorImage: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=400",
  directorMessage: "การศึกษาในศตวรรษที่ 21 ไม่ใช่เพียงแค่การจดจำตำรา แต่คือการบ่มเพาะทักษะการคิดวิเคราะห์ ความคิดสร้างสรรค์ และการปรับตัวให้เข้ากับเทคโนโลยีที่ก้าวหน้าไปอย่างรวดเร็ว โรงเรียนภู่วิทยาพร้อมสนับสนุนเด็กไทยทุกคนสู่ความเป็นเลิศในระดับสากล",
  mapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3875.143831825754!2d100.56111451527393!3d13.77196020059524!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30e29e927c34d31d%3A0x6b7cf4b64f33b9cf!2sUniversity%20of%20the%20Thai%20Chamber%20of%20Commerce!5e0!3m2!1sen!2sth!4v1650000000000!5m2!1sen!2sth",
  socialFb: "https://facebook.com",
  socialYoutube: "https://youtube.com",
  socialLine: "https://line.me"
};

// Seed initial data helper
export async function seedInitialDataIfEmpty() {
  try {
    // 1. Seed School Info (or force update name if it contains "โรงเรียนนวัตกรรมวิทยา")
    const infoSnap = await getDocs(collection(db, "school_info"));
    if (infoSnap.empty) {
      await setDoc(doc(db, "school_info", "general"), defaultSchoolInfo);
      console.log("Seeded general school info.");
    } else {
      const generalDoc = infoSnap.docs.find(d => d.id === "general");
      if (generalDoc) {
        const data = generalDoc.data();
        if (data.name === "โรงเรียนนวัตกรรมวิทยา" || !data.name) {
          await setDoc(doc(db, "school_info", "general"), defaultSchoolInfo);
          console.log("Updated general school info to โรงเรียนภู่วิทยา.");
        }
      }
    }

    // 2. Seed News
    const newsSnap = await getDocs(collection(db, "news"));
    if (newsSnap.empty) {
      const initialNews: NewsItem[] = [
        {
          id: "news-1",
          title: "พิธีเปิดอาคารเรียนหลังใหม่ 'อาคารภู่วิทยา 80 ปี' ยกระดับห้องเรียน Smart Classroom",
          content: "โรงเรียนภู่วิทยาได้จัดพิธีเปิดอาคารเรียนหลังใหม่อย่างเป็นทางการ โดยได้รับเกียรติจากเลขาธิการคณะกรรมการการศึกษาขั้นพื้นฐานมาเป็นประธานในพิธี อาคารใหม่นี้ประกอบด้วยห้องเรียนอัจฉริยะ (Smart Classroom) ที่เพียบพร้อมด้วยจออินเตอร์แอคทีฟ ไอแพดเพื่อการศึกษา และห้องทดลองวิทยาศาสตร์ระดับมาตรฐานสากลเพื่อเพิ่มศักยภาพการเรียนรู้อย่างเต็มพิกัด",
          image: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&q=80&w=800",
          date: "1 กรกฎาคม 2026",
          createdAt: new Date()
        },
        {
          id: "news-2",
          title: "ทีมนักเรียนโรงเรียนภู่วิทยาคว้ารางวัลชนะเลิศการแข่งขันเขียนโค้ดและหุ่นยนต์ระดับประเทศ",
          content: "แสดงความยินดีกับ นายเทวฤทธิ์ มุ่งมั่น และ นางสาวพิชญา เก่งกาจ นักเรียนชั้นมัธยมศึกษาปีที่ 5 ที่คว้ารางวัลชนะเลิศถ้วยพระราชทาน ในการแข่งขันพัฒนาหุ่นยนต์กู้ภัยอัตโนมัติ ประจำปี 2026 โดยใช้ปัญญาประดิษฐ์ (AI) ในการประมวลผลสิ่งกีดขวาง ได้สร้างชื่อเสียงและความภาคภูมิใจให้แก่สถาบันเป็นอย่างยิ่ง",
          image: "https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&q=80&w=800",
          date: "28 มิถุนายน 2026",
          createdAt: new Date()
        },
        {
          id: "news-3",
          title: "บรรยากาศสุดอบอุ่น กิจกรรมต้อนรับและปฐมนิเทศนักเรียนใหม่ ประจำปีการศึกษา 2026",
          content: "เริ่มก้าวแรกในรั้วโรงเรียนด้วยรอยยิ้ม โรงเรียนได้จัดกิจกรรมต้อนรับนักเรียนใหม่ระดับชั้น ม.1 และ ม.4 อย่างเป็นทางการ มีกิจกรรมนันทนาการสานสัมพันธ์ระหว่างรุ่นพี่-รุ่นน้อง รวมถึงการแนะแนวแนวทางการเรียนรู้แบบ Active Learning โดยผอ. ดร.สมศักดิ์ รุ่งเรืองวิริยะ ได้ร่วมกล่าวต้อนรับและให้โอวาทอย่างอบอุ่นแก่ผู้ปกครองและนักเรียน",
          image: "https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?auto=format&fit=crop&q=80&w=800",
          date: "15 พฤษภาคม 2026",
          createdAt: new Date()
        }
      ];

      const batch = writeBatch(db);
      initialNews.forEach((news) => {
        const docRef = doc(collection(db, "news"), news.id);
        batch.set(docRef, news);
      });
      await batch.commit();
      console.log("Seeded initial news items.");
    }

    // 3. Seed Gallery
    const gallerySnap = await getDocs(collection(db, "gallery"));
    if (gallerySnap.empty) {
      const initialGallery: GalleryItem[] = [
        {
          id: "gal-1",
          image: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&q=80&w=800",
          caption: "นักเรียนชั้น ม.6 เรียนรู้วิชาเคมีผ่านการลงมือปฏิบัติจริงในห้องทดลอง",
          date: "22 มิถุนายน 2026",
          createdAt: new Date()
        },
        {
          id: "gal-2",
          image: "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&q=80&w=800",
          caption: "บรรยากาศการแข่งขันกีฬาภายใน 'อินโนเกมส์ ครั้งที่ 15' สุดคึกคัก",
          date: "10 มิถุนายน 2026",
          createdAt: new Date()
        },
        {
          id: "gal-3",
          image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&q=80&w=800",
          caption: "วงโยธวาทิตประจำโรงเรียนร่วมแสดงดนตรีในงานต้อนรับแขกต่างประเทศ",
          date: "5 มิถุนายน 2026",
          createdAt: new Date()
        },
        {
          id: "gal-4",
          image: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&q=80&w=800",
          caption: "ค่ายเขียนโค้ดวิชาคอมพิวเตอร์เพื่อบ่มเพาะทักษะดิจิทัลของนักเรียนชั้น ม.ต้น",
          date: "1 มิถุนายน 2026",
          createdAt: new Date()
        }
      ];

      const batch = writeBatch(db);
      initialGallery.forEach((item) => {
        const docRef = doc(collection(db, "gallery"), item.id);
        batch.set(docRef, item);
      });
      await batch.commit();
      console.log("Seeded initial gallery items.");
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "initial-seed");
  }
}
