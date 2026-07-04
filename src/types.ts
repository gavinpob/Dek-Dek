export interface NewsItem {
  id: string;
  title: string;
  content: string;
  image: string;
  date: string;
  createdAt?: any;
}

export interface GalleryItem {
  id: string;
  image: string;
  caption: string;
  date: string;
  createdAt?: any;
}

export interface SchoolInfo {
  name: string;
  englishName: string;
  vision: string;
  history: string;
  phone: string;
  email: string;
  address: string;
  directorName: string;
  directorImage: string;
  directorMessage: string;
  mapEmbedUrl: string;
  socialFb?: string;
  socialYoutube?: string;
  socialLine?: string;
}
