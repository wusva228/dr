
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateTShirtStory } from './services/geminiService';
import MediaPipePose from '@mediapipe/pose';


// --- TELEGRAM WEB APP SETUP ---
declare global {
  interface Window {
    Telegram: any;
  }
}
const WebApp = window.Telegram?.WebApp;


// --- TYPES ---
export interface TShirtColor {
  name: 'белый' | 'черный' | 'бежевый';
  imageUrl: string;
}

export interface TShirt {
  id: number;
  name: string;
  price: string;
  colors: TShirtColor[];
  overlayUrl: string;
  ozonUrl?: string;
  yandexMarketUrl?: string;
}

export interface CartItem {
  id: string; // Composite key: `${tshirtId}-${colorName}`
  tshirtId: number;
  name: string;
  price: string;
  color: string;
  imageUrl: string;
  quantity: number;
}

export interface SelectedTShirtInfo {
    tshirt: TShirt;
    color: TShirtColor;
}

// Custom type definition for MediaPipe Pose results to solve module import issue.
interface PoseResults {
  poseLandmarks: {
    x: number;
    y: number;
    z: number;
    visibility?: number;
  }[];
}


type View = 'CATALOG' | 'TRY_ON' | 'DESIGNER' | 'ADMIN';

// --- CONSTANTS / MOCK DATA ---
const INITIAL_TSHIRTS: TShirt[] = [
  { 
    id: 1, 
    name: "Перунов Цвет", 
    price: "2499 ₽", 
    colors: [
        { name: 'белый', imageUrl: "https://i.ibb.co/dG4S8zM/slavic-t-1.png"},
        { name: 'черный', imageUrl: "https://i.ibb.co/b3D4vBD/slavic-t-1-black.png" },
        { name: 'бежевый', imageUrl: "https://i.ibb.co/L9Y0xR7/slavic-t-1-beige.png" }
    ],
    overlayUrl: "https://i.ibb.co/6y4nL4M/tshirt-overlay.png",
    ozonUrl: "https://ozon.ru",
    yandexMarketUrl: "https://market.yandex.ru"
  },
   { 
    id: 2, 
    name: "Лесной Дух", 
    price: "2299 ₽", 
    colors: [
        { name: 'белый', imageUrl: "https://i.ibb.co/HCv9fPq/slavic-t-2.png"},
        { name: 'черный', imageUrl: "https://i.ibb.co/yprL5g2/slavic-t-2-black.png" },
        { name: 'бежевый', imageUrl: "https://i.ibb.co/k0T3jJ4/slavic-t-2-beige.png" }
    ],
    overlayUrl: "https://i.ibb.co/6y4nL4M/tshirt-overlay.png" 
  },
  { 
    id: 3, 
    name: "Солнцеворот", 
    price: "2599 ₽", 
    colors: [
        { name: 'белый', imageUrl: "https://i.ibb.co/CbcR3t6/slavic-t-3.png"},
        { name: 'черный', imageUrl: "https://i.ibb.co/VMywRzJ/slavic-t-3-black.png" },
        { name: 'бежевый', imageUrl: "https://i.ibb.co/k8W9kS7/slavic-t-3-beige.png" }
    ],
    overlayUrl: "https://i.ibb.co/6y4nL4M/tshirt-overlay.png" 
  },
   { 
    id: 4, 
    name: "Волчья Стая", 
    price: "2799 ₽", 
    colors: [
        { name: 'белый', imageUrl: "https://i.ibb.co/8DBVpLd/slavic-t-4.png"},
        { name: 'черный', imageUrl: "https://i.ibb.co/GHYxXZg/slavic-t-4-black.png" },
        { name: 'бежевый', imageUrl: "https://i.ibb.co/K2MTMdd/slavic-t-4-beige.png" }
    ],
    overlayUrl: "https://i.ibb.co/6y4nL4M/tshirt-overlay.png" 
  },
];

const ADMIN_PASSWORD = "1234";

// --- SVG ICONS ---
const SlavicIcon1 = () => <svg viewBox="0 0 100 100" className="w-full h-full fill-current"><path d="M50 0L60 10L50 20L40 10L50 0ZM50 25L60 35L50 45L40 35L50 25ZM50 50L60 60L50 70L40 60L50 50ZM50 75L60 85L50 95L40 85L50 75ZM25 12.5L35 22.5L25 32.5L15 22.5L25 12.5ZM75 12.5L85 22.5L75 32.5L65 22.5L75 12.5ZM25 62.5L35 72.5L25 82.5L15 72.5L25 62.5ZM75 62.5L85 72.5L75 82.5L65 72.5L75 62.5Z"/></svg>;
const SlavicIcon2 = () => <svg viewBox="0 0 100 100" className="w-full h-full fill-current"><path d="M50,5 L95,50 L50,95 L5,50 L50,5 Z M50,20 L80,50 L50,80 L20,50 L50,20 Z"/></svg>;
const SlavicIcon3 = () => <svg viewBox="0 0 100 100" className="w-full h-full fill-current"><path d="M50 10A40 40 0 1 0 50 90A40 40 0 1 0 50 10ZM50 20A30 30 0 1 1 50 80A30 30 0 1 1 50 20Z M50 30 L70 50 L50 70 L30 50 Z"/></svg>;

const ICONS = [
    { id: 'icon1', component: SlavicIcon1 },
    { id: 'icon2', component: SlavicIcon2 },
    { id: 'icon3', component: SlavicIcon3 },
]

const CartIcon: React.FC<{count: number}> = ({count}) => (
    <div className="relative">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        {count > 0 && <span className="absolute -top-2 -right-2 bg-red-600 text-[var(--tg-theme-button-text-color, #ffffff)] text-xs rounded-full h-5 w-5 flex items-center justify-center">{count}</span>}
    </div>
);


// --- UI COMPONENTS ---

const Header: React.FC<{ onNavigate: (view: View) => void, onCartClick: () => void, onAdminClick: () => void, cartCount: number }> = ({ onNavigate, onCartClick, onAdminClick, cartCount }) => (
  <header className="py-6 text-center border-b-2 border-[var(--tg-theme-secondary-bg-color, #2a3340)] mb-8">
    <h1 className="font-serif text-5xl font-bold text-[var(--tg-theme-text-color)] tracking-wider">Душа Руси</h1>
    <p className="text-[var(--tg-theme-hint-color)] mt-2">Одежда с характером предков</p>
    <nav className="flex justify-center items-center gap-6 mt-6">
        <button onClick={() => onNavigate('CATALOG')} className="text-[var(--tg-theme-link-color)] hover:opacity-80 transition-opacity">Каталог</button>
        <button onClick={() => onNavigate('DESIGNER')} className="text-[var(--tg-theme-link-color)] hover:opacity-80 transition-opacity">Конструктор</button>
        <button onClick={onAdminClick} className="text-[var(--tg-theme-link-color)] hover:opacity-80 transition-opacity">Админка</button>
        <button onClick={onCartClick} className="text-[var(--tg-theme-link-color)] hover:opacity-80 transition-opacity">
            <CartIcon count={cartCount} />
        </button>
    </nav>
  </header>
);

const SlavicDivider: React.FC = () => (
    <div className="flex justify-center items-center my-8">
        <div className="flex-grow border-t border-[var(--tg-theme-secondary-bg-color, #e0e0e0)]"></div>
        <svg width="50" height="20" viewBox="0 0 100 40" className="mx-4 text-red-500" fill="currentColor">
            <path d="M50 0 L60 10 L50 20 L40 10 Z"></path>
            <path d="M20 10 L30 20 L20 30 L10 20 Z"></path>
            <path d="M80 10 L90 20 L80 30 L70 20 Z"></path>
        </svg>
        <div className="flex-grow border-t border-[var(--tg-theme-secondary-bg-color, #e0e0e0)]"></div>
    </div>
);

const CartModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    cart: CartItem[];
    onUpdateQuantity: (itemId: string, newQuantity: number) => void;
    onRemove: (itemId: string) => void;
}> = ({ isOpen, onClose, cart, onUpdateQuantity, onRemove }) => {
    if (!isOpen) return null;

    const totalPrice = cart.reduce((total, item) => {
        const price = parseFloat(item.price.replace(/[^0-9.-]+/g, ""));
        return total + price * item.quantity;
    }, 0);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50" onClick={onClose}>
            <div className="bg-[var(--tg-theme-bg-color)] rounded-lg shadow-xl w-full max-w-2xl border border-[var(--tg-theme-secondary-bg-color)] m-4" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-[var(--tg-theme-secondary-bg-color)] flex justify-between items-center">
                    <h2 className="font-serif text-3xl text-[var(--tg-theme-text-color)]">Корзина</h2>
                    <button onClick={onClose} className="text-[var(--tg-theme-hint-color)] hover:text-[var(--tg-theme-text-color)] text-2xl">&times;</button>
                </div>
                <div className="p-6 max-h-[60vh] overflow-y-auto">
                    {cart.length === 0 ? (
                        <p className="text-[var(--tg-theme-hint-color)] text-center">Ваша корзина пуста.</p>
                    ) : (
                        <div className="space-y-4">
                            {cart.map(item => (
                                <div key={item.id} className="flex items-center gap-4">
                                    <img src={item.imageUrl} alt={item.name} className="w-24 h-24 object-cover rounded-md"/>
                                    <div className="flex-grow">
                                        <h3 className="text-lg text-[var(--tg-theme-text-color)] font-semibold">{item.name}</h3>
                                        <p className="text-sm text-[var(--tg-theme-hint-color)]">Цвет: {item.color}</p>
                                        <p className="text-md text-[var(--tg-theme-text-color)]">{item.price}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => onUpdateQuantity(item.id, item.quantity - 1)} className="bg-[var(--tg-theme-secondary-bg-color)] w-8 h-8 rounded">-</button>
                                        <span className="w-8 text-center">{item.quantity}</span>
                                        <button onClick={() => onUpdateQuantity(item.id, item.quantity + 1)} className="bg-[var(--tg-theme-secondary-bg-color)] w-8 h-8 rounded">+</button>
                                    </div>
                                    <button onClick={() => onRemove(item.id)} className="text-red-500 hover:text-red-400 font-bold ml-4">Удалить</button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                 <div className="p-6 border-t border-[var(--tg-theme-secondary-bg-color)]">
                    <div className="flex justify-between items-center text-xl text-[var(--tg-theme-text-color)] font-bold">
                        <span>Итого:</span>
                        <span>{totalPrice.toLocaleString('ru-RU')} ₽</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

const PasswordModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (password: string) => boolean;
}> = ({ isOpen, onClose, onSubmit }) => {
    if (!isOpen) return null;

    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const success = onSubmit(password);
        if (!success) {
            setError('Неверный пароль. Попробуйте еще раз.');
            setPassword('');
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50" onClick={onClose}>
            <div className="bg-[var(--tg-theme-bg-color)] rounded-lg shadow-xl w-full max-w-sm border border-[var(--tg-theme-secondary-bg-color)] m-4" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-[var(--tg-theme-secondary-bg-color)] flex justify-between items-center">
                    <h2 className="font-serif text-2xl text-[var(--tg-theme-text-color)]">Доступ к Админке</h2>
                    <button onClick={onClose} className="text-[var(--tg-theme-hint-color)] hover:text-[var(--tg-theme-text-color)] text-2xl">&times;</button>
                </div>
                <form onSubmit={handleSubmit} className="p-6">
                    <label htmlFor="admin-password" className="block text-[var(--tg-theme-hint-color)] mb-2">Введите пароль:</label>
                    <input
                        id="admin-password"
                        type="password"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setError('');
                        }}
                        autoFocus
                        className="w-full bg-[var(--tg-theme-secondary-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                    <button
                        type="submit"
                        className="w-full mt-4 bg-red-700 text-white font-bold py-2 px-4 rounded-lg border-b-4 border-red-800 hover:bg-red-600 hover:border-red-700 transition-all duration-200"
                    >
                        Войти
                    </button>
                </form>
            </div>
        </div>
    );
};


interface TShirtCardProps {
  tshirt: TShirt;
  onSelect: (tshirt: TShirt, color: TShirtColor) => void;
  onAddToCart: (tshirt: TShirt, color: TShirtColor) => void;
}

const TShirtCard: React.FC<TShirtCardProps> = ({ tshirt, onSelect, onAddToCart }) => {
    const [selectedColor, setSelectedColor] = useState<TShirtColor>(tshirt.colors[0]);

    const colorMap = {
        'белый': 'bg-white',
        'черный': 'bg-black',
        'бежевый': 'bg-yellow-200'
    };

    return (
      <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-lg overflow-hidden shadow-xl border border-gray-700 hover:border-red-500 transition-all duration-300 transform hover:-translate-y-1 group flex flex-col">
        <img src={selectedColor.imageUrl} alt={tshirt.name} className="w-full h-96 object-cover" />
        <div className="p-4 flex flex-col flex-grow">
          <h3 className="font-serif text-2xl text-[var(--tg-theme-text-color)]">{tshirt.name}</h3>
          <p className="text-xl text-[var(--tg-theme-text-color)] font-semibold mt-2">{tshirt.price}</p>
          
          <div className="mt-4">
              <span className="text-sm text-[var(--tg-theme-hint-color)]">Цвет:</span>
              <div className="flex gap-2 mt-1">
                  {tshirt.colors.map(color => (
                      <button 
                        key={color.name}
                        onClick={() => setSelectedColor(color)}
                        className={`w-8 h-8 rounded-full border-2 border-gray-500 ${colorMap[color.name]} ${selectedColor.name === color.name ? `ring-2 ring-offset-2 ring-red-500 ring-offset-[var(--tg-theme-secondary-bg-color)]` : ''}`}
                        aria-label={`Выбрать цвет ${color.name}`}
                        />
                  ))}
              </div>
          </div>
          
          <div className="mt-auto pt-4 space-y-2">
            <button
                onClick={() => onAddToCart(tshirt, selectedColor)}
                className="w-full bg-gray-700 text-white font-bold py-2 px-4 rounded-lg border-b-2 border-gray-800 hover:bg-gray-600 hover:border-gray-700 transition-all duration-200"
              >
                В корзину
            </button>
            <button
              onClick={() => onSelect(tshirt, selectedColor)}
              className="w-full bg-[var(--tg-theme-button-color, #ff0000)] text-[var(--tg-theme-button-text-color, #ffffff)] font-bold py-2 px-4 rounded-lg hover:opacity-90 transition-all duration-200"
            >
              Примерить
            </button>
          </div>
        </div>
      </div>
    );
}

const CatalogView: React.FC<{tshirts: TShirt[], onSelect: (tshirt: TShirt, color: TShirtColor) => void, onAddToCart: (tshirt: TShirt, color: TShirtColor) => void}> = ({tshirts, onSelect, onAddToCart}) => (
    <>
        <SlavicDivider />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {tshirts.map(tshirt => (
                <TShirtCard key={tshirt.id} tshirt={tshirt} onSelect={onSelect} onAddToCart={onAddToCart}/>
            ))}
        </div>
    </>
)


interface TryOnViewProps {
  selectedInfo: SelectedTShirtInfo;
}

const TryOnView: React.FC<TryOnViewProps> = ({ selectedInfo }) => {
  const { tshirt } = selectedInfo;
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tshirtImgRef = useRef<HTMLImageElement>(new Image());
  const [story, setStory] = useState('');
  const [isStoryLoading, setIsStoryLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isModelLoading, setIsModelLoading] = useState(true);

  useEffect(() => {
    const img = tshirtImgRef.current;
    img.crossOrigin = "anonymous";
    img.src = tshirt.overlayUrl;
  }, [tshirt.overlayUrl]);

  useEffect(() => {
    const videoElement = videoRef.current;
    const canvasElement = canvasRef.current;
    if (!videoElement || !canvasElement) return;

    const canvasCtx = canvasElement.getContext('2d');
    if (!canvasCtx) return;
    
    let isComponentMounted = true;
    let animationFrameId: number;

    const pose = new MediaPipePose.Pose({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
    });

    pose.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      enableSegmentation: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    
    const onPoseResults = (results: PoseResults) => {
      if (!isComponentMounted || !canvasCtx || !videoElement || !canvasElement) return;

      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
      canvasCtx.translate(canvasElement.width, 0);
      canvasCtx.scale(-1, 1);
      canvasCtx.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);
      
      if (results.poseLandmarks) {
        const landmarks = results.poseLandmarks;
        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];

        if (leftShoulder && rightShoulder && (leftShoulder.visibility ?? 0) > 0.6 && (rightShoulder.visibility ?? 0) > 0.6) {
          const shoulderCenterX = (leftShoulder.x + rightShoulder.x) / 2 * canvasElement.width;
          const shoulderCenterY = (leftShoulder.y + rightShoulder.y) / 2 * canvasElement.height;
          const shoulderWidth = Math.hypot(leftShoulder.x - rightShoulder.x, leftShoulder.y - rightShoulder.y) * canvasElement.width;
          const angle = Math.atan2(leftShoulder.y - rightShoulder.y, leftShoulder.x - rightShoulder.x);
          const tshirtImage = tshirtImgRef.current;

          if (tshirtImage.complete && tshirtImage.naturalWidth > 0) {
              const tshirtAspectRatio = tshirtImage.naturalHeight / tshirtImage.naturalWidth;
              const targetWidth = shoulderWidth * 1.8;
              const targetHeight = targetWidth * tshirtAspectRatio;

              canvasCtx.save();
              canvasCtx.translate(shoulderCenterX, shoulderCenterY);
              canvasCtx.rotate(angle);
              canvasCtx.drawImage(tshirtImage, -targetWidth / 2, -targetWidth * 0.1, targetWidth, targetHeight);
              canvasCtx.restore();
          }
        }
      }
      canvasCtx.restore();
    }

    pose.onResults(onPoseResults);

    const startCameraAndPose = async () => {
      setIsModelLoading(true);
      try {
        await pose.initialize();
        if(!isComponentMounted) return;

        setIsModelLoading(false);
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
        if(!isComponentMounted) {
            stream.getTracks().forEach(track => track.stop());
            return;
        };

        videoElement.srcObject = stream;
        videoElement.onloadedmetadata = () => {
          videoElement.play();
          canvasElement.width = videoElement.videoWidth;
          canvasElement.height = videoElement.videoHeight;
          sendFrames();
        };
      } catch (err) {
        console.error("Initialization or camera error:", err);
        setCameraError("Не удалось запустить примерку. Проверьте разрешения для камеры.");
        setIsModelLoading(false);
      }
    };

    startCameraAndPose();

    async function sendFrames() {
        if (!isComponentMounted || videoElement.paused || videoElement.ended) return;
        try {
            await pose.send({ image: videoElement });
        } catch(e) { console.error(e); } 
        finally { animationFrameId = requestAnimationFrame(sendFrames); }
    }

    return () => {
      isComponentMounted = false;
      cancelAnimationFrame(animationFrameId);
      if (videoElement && videoElement.srcObject) {
        (videoElement.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
      pose.close();
    };
  }, [tshirt.overlayUrl]);

  const handleGenerateStory = useCallback(async () => {
    setIsStoryLoading(true);
    setStory('');
    const generatedStory = await generateTShirtStory(tshirt.name);
    setStory(generatedStory);
    setIsStoryLoading(false);
  }, [tshirt.name]);

  return (
    <div className="flex flex-col items-center w-full px-4">
      <div className="w-full max-w-4xl mx-auto flex flex-col md:flex-row gap-6">
        <div className="relative w-full md:w-1/2 bg-black rounded-lg overflow-hidden border-2 border-red-800/50 shadow-lg aspect-[9/16] md:aspect-auto">
          <video ref={videoRef} autoPlay playsInline className="hidden"></video>
          <canvas ref={canvasRef} className="w-full h-full object-contain" />
           {(isModelLoading || cameraError) && (
             <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-70 text-center p-4">
                <p className="text-white text-lg">{cameraError ? cameraError : 'Загрузка модели для примерки... ✨'}</p>
            </div>
          )}
        </div>
        
        <div className="md:w-1/2 flex flex-col items-start bg-[var(--tg-theme-secondary-bg-color)] p-6 rounded-lg">
          <h2 className="font-serif text-4xl text-[var(--tg-theme-text-color)]">{tshirt.name}</h2>
          <p className="text-2xl text-[var(--tg-theme-text-color)] font-semibold mt-2">{tshirt.price}</p>
          <SlavicDivider />
          <button
            onClick={handleGenerateStory}
            disabled={isStoryLoading}
            className="w-full bg-[var(--tg-theme-button-color, #ff0000)] text-[var(--tg-theme-button-text-color, #ffffff)] font-bold py-3 px-4 rounded-lg hover:opacity-90 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isStoryLoading ? 'Духи шепчут...' : 'Сотворить легенду'}
          </button>
          <div className="mt-4 w-full h-48 bg-[var(--tg-theme-bg-color)] p-3 rounded-md border border-[var(--tg-theme-secondary-bg-color)] overflow-y-auto text-[var(--tg-theme-text-color)] text-sm italic leading-relaxed">
            {isStoryLoading && <p>Древние сказители творят вашу историю...</p>}
            {story}
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminView: React.FC<{
    tshirts: TShirt[],
    formState: any,
    editingId: number | null,
    onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void,
    onDelete: (id: number) => void,
    onStartEdit: (tshirt: TShirt) => void,
}> = ({ tshirts, formState, editingId, onInputChange, onDelete, onStartEdit }) => {
    return (
        <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row gap-8">
            <div className="lg:w-1/3 bg-[var(--tg-theme-secondary-bg-color)] p-6 rounded-lg">
                <h2 className="font-serif text-3xl text-[var(--tg-theme-text-color)] mb-4">{editingId ? "Изменить" : "Добавить"} футболку</h2>
                <form id="admin-form" className="space-y-3">
                    <input type="text" name="name" placeholder="Название" value={formState.name} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="price" placeholder="Цена (напр. 2999 ₽)" value={formState.price} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="imageUrlWhite" placeholder="URL изображения (белый)" value={formState.imageUrlWhite} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="imageUrlBlack" placeholder="URL изображения (черный)" value={formState.imageUrlBlack} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="imageUrlBeige" placeholder="URL изображения (бежевый)" value={formState.imageUrlBeige} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="ozonUrl" placeholder="URL на Ozon" value={formState.ozonUrl} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                    <input type="text" name="yandexMarketUrl" placeholder="URL на Яндекс.Маркет" value={formState.yandexMarketUrl} onChange={onInputChange} className="w-full bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500"/>
                </form>
            </div>
            <div className="lg:w-2/3 bg-[var(--tg-theme-secondary-bg-color)] p-6 rounded-lg">
                <h2 className="font-serif text-3xl text-[var(--tg-theme-text-color)] mb-4">Каталог</h2>
                <div className="space-y-3 h-[70vh] overflow-y-auto pr-2">
                    {tshirts.map(tshirt => (
                        <div key={tshirt.id} className="flex justify-between items-center bg-[var(--tg-theme-bg-color)] p-3 rounded-md">
                           <div>
                             <p className="text-[var(--tg-theme-text-color)] font-semibold">{tshirt.name}</p>
                             <p className="text-sm text-[var(--tg-theme-hint-color)]">{tshirt.price}</p>
                           </div>
                           <div className="flex gap-4">
                             <button onClick={() => onStartEdit(tshirt)} className="text-[var(--tg-theme-link-color)] hover:opacity-80 font-bold">Изменить</button>
                             <button onClick={() => onDelete(tshirt.id)} className="text-red-500 hover:text-red-400 font-bold">Удалить</button>
                           </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

interface DesignElement {
    id: string;
    type: 'text' | 'icon';
    content: string; // text content or icon id
    x: number;
    y: number;
    scale: number;
}

const DraggableItem: React.FC<{
    element: DesignElement,
    onUpdate: (id: string, newProps: Partial<DesignElement>) => void,
    children: React.ReactNode
}> = ({element, onUpdate, children}) => {
    
    const handleDrag = (e: React.DragEvent) => {
        if(e.clientX === 0 && e.clientY === 0) return;
        onUpdate(element.id, { x: element.x + e.movementX, y: element.y + e.movementY });
    };

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const newScale = element.scale - e.deltaY * 0.001;
        onUpdate(element.id, { scale: Math.max(0.2, newScale) });
    };
    
    return (
        <div 
            draggable="true"
            onDrag={handleDrag}
            onDragStart={(e) => e.dataTransfer.setDragImage(new Image(), 0, 0)}
            onWheel={handleWheel}
            className="absolute cursor-move"
            style={{ left: element.x, top: element.y, transform: `scale(${element.scale})` }}
        >
            {children}
        </div>
    );
};


const DesignerView: React.FC<{
    baseColor: 'белый' | 'красный',
    setBaseColor: (color: 'белый' | 'красный') => void,
    elements: DesignElement[],
    textInput: string,
    setTextInput: (text: string) => void,
    onAddElement: (type: 'text' | 'icon', content: string) => void,
    onUpdateElement: (id: string, newProps: Partial<DesignElement>) => void,
}> = ({ baseColor, setBaseColor, elements, textInput, setTextInput, onAddElement, onUpdateElement }) => {
    return (
        <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row gap-8 px-4">
            <div className="md:w-1/3 bg-[var(--tg-theme-secondary-bg-color)] p-6 rounded-lg flex flex-col gap-6">
                <div>
                    <h3 className="font-serif text-2xl text-[var(--tg-theme-text-color)] mb-3">1. Основа</h3>
                    <div className="flex gap-4">
                        <button onClick={() => setBaseColor('белый')} className={`w-16 h-16 rounded-md bg-white ${baseColor === 'белый' ? 'ring-2 ring-red-500' : ''}`}></button>
                        <button onClick={() => setBaseColor('красный')} className={`w-16 h-16 rounded-md bg-red-600 ${baseColor === 'красный' ? 'ring-2 ring-red-500' : ''}`}></button>
                    </div>
                </div>
                 <div>
                    <h3 className="font-serif text-2xl text-[var(--tg-theme-text-color)] mb-3">2. Текст</h3>
                    <div className="flex gap-2">
                         <input type="text" value={textInput} onChange={e => setTextInput(e.target.value)} placeholder="Ваша надпись..." className="flex-grow bg-[var(--tg-theme-bg-color)] border border-gray-600 rounded-md p-2 text-[var(--tg-theme-text-color)] focus:outline-none focus:ring-2 focus:ring-red-500" />
                         <button onClick={() => onAddElement('text', textInput)} className="bg-red-700 text-white font-bold p-2 rounded-lg">+</button>
                    </div>
                </div>
                 <div>
                    <h3 className="font-serif text-2xl text-[var(--tg-theme-text-color)] mb-3">3. Символы</h3>
                    <div className="flex gap-4">
                        {ICONS.map(icon => (
                             <button key={icon.id} onClick={() => onAddElement('icon', icon.id)} className="w-16 h-16 bg-gray-700 rounded-md p-2 text-white hover:bg-gray-600 hover:text-red-500 transition-colors">
                                 {icon.component()}
                             </button>
                        ))}
                    </div>
                </div>
            </div>
            <div className="md:w-2/3 h-[75vh] bg-gray-700 rounded-lg relative overflow-hidden border-2 border-red-800/50">
                <img src={baseColor === 'белый' ? 'https://i.ibb.co/sKkLwn7/tshirt-base-white.png' : 'https://i.ibb.co/dKy6b0D/tshirt-base-red.png'} className="w-full h-full object-contain"/>
                {elements.map(el => (
                    <DraggableItem key={el.id} element={el} onUpdate={onUpdateElement}>
                        {el.type === 'text' ? (
                            <span className="text-3xl font-bold text-black" style={{ textShadow: '0 0 2px white, 0 0 2px white' }}>{el.content}</span>
                        ) : (
                            <div className="w-20 h-20 text-black">
                                {ICONS.find(i => i.id === el.content)?.component()}
                            </div>
                        )}
                    </DraggableItem>
                ))}
            </div>
        </div>
    )
}


// --- MAIN APP COMPONENT ---
export default function App() {
  const [tshirts, setTshirts] = useState<TShirt[]>(INITIAL_TSHIRTS);
  const [view, setView] = useState<View>('CATALOG');
  const [selectedTShirtInfo, setSelectedTShirtInfo] = useState<SelectedTShirtInfo | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  
  // Admin State
  const initialAdminFormState = { name: '', price: '', ozonUrl: '', yandexMarketUrl: '', imageUrlWhite: '', imageUrlBlack: '', imageUrlBeige: '' };
  const [adminFormState, setAdminFormState] = useState(initialAdminFormState);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Designer State
  const [designerBaseColor, setDesignerBaseColor] = useState<'белый' | 'красный'>('белый');
  const [designerElements, setDesignerElements] = useState<DesignElement[]>([]);
  const [designerTextInput, setDesignerTextInput] = useState('');


  const handleBackToDefault = useCallback(() => {
    setSelectedTShirtInfo(null);
    setEditingId(null);
    setAdminFormState(initialAdminFormState);
    setView('CATALOG');
  }, []);

  // --- Telegram Integration Effects ---
  useEffect(() => {
    if (!WebApp) return;
    WebApp.ready();
    WebApp.BackButton.onClick(handleBackToDefault);
  }, [handleBackToDefault]);

  useEffect(() => {
    if (!WebApp) return;
    if (view === 'CATALOG' && !isCartOpen) {
        WebApp.BackButton.hide();
    } else {
        WebApp.BackButton.show();
    }
  }, [view, isCartOpen]);

  // Main Button Logic
  useEffect(() => {
    if (!WebApp) return;

    const cartCheckoutHandler = () => {
        if (cart.length > 0) {
            WebApp.showAlert(`Заказ будет оформлен. Спасибо!`);
            setIsCartOpen(false);
        }
    };
    
    const adminSubmitHandler = () => handleAdminFormSubmit();
    const designerTryOnHandler = () => handleDesignerTryOn();

    if (isCartOpen) {
        const totalPrice = cart.reduce((total, item) => total + parseFloat(item.price.replace(/[^0-9.-]+/g, "")) * item.quantity, 0);
        WebApp.MainButton.setText(`Оформить заказ на ${totalPrice.toLocaleString('ru-RU')} ₽`);
        WebApp.MainButton.onClick(cartCheckoutHandler);
        WebApp.MainButton.show();
    } else if (view === 'ADMIN') {
        WebApp.MainButton.setText(editingId ? "Обновить футболку" : "Добавить футболку");
        WebApp.MainButton.onClick(adminSubmitHandler);
        WebApp.MainButton.show();
    } else if (view === 'DESIGNER') {
        WebApp.MainButton.setText("Примерить дизайн");
        WebApp.MainButton.onClick(designerTryOnHandler);
        WebApp.MainButton.show();
    } else {
        WebApp.MainButton.hide();
    }
    
    return () => { // Cleanup
        WebApp.MainButton.offClick(cartCheckoutHandler);
        WebApp.MainButton.offClick(adminSubmitHandler);
        WebApp.MainButton.offClick(designerTryOnHandler);
    }

  }, [view, isCartOpen, cart, editingId, designerBaseColor, designerElements]);


  // --- View Handlers ---
  const handleSelectTShirt = (tshirt: TShirt, color: TShirtColor) => {
    setSelectedTShirtInfo({tshirt, color});
    setView('TRY_ON');
  };

  const handleDesignComplete = (selectedInfo: SelectedTShirtInfo) => {
    setSelectedTShirtInfo(selectedInfo);
    setView('TRY_ON');
  };
  
  // --- Cart Handlers ---
  const handleAddToCart = (tshirt: TShirt, color: TShirtColor) => {
    WebApp?.HapticFeedback.notificationOccurred('success');
    const cartItemId = `${tshirt.id}-${color.name}`;
    setCart(prevCart => {
        const existingItem = prevCart.find(item => item.id === cartItemId);
        if (existingItem) {
            return prevCart.map(item => item.id === cartItemId ? { ...item, quantity: item.quantity + 1 } : item);
        } else {
            return [...prevCart, { id: cartItemId, tshirtId: tshirt.id, name: tshirt.name, price: tshirt.price, color: color.name, imageUrl: color.imageUrl, quantity: 1 }];
        }
    });
  }
  
  const handleUpdateCartQuantity = (itemId: string, newQuantity: number) => {
      if(newQuantity <= 0) { handleRemoveFromCart(itemId); return; }
      setCart(prev => prev.map(item => item.id === itemId ? {...item, quantity: newQuantity} : item));
  }
  
  const handleRemoveFromCart = (itemId: string) => {
      setCart(prev => prev.filter(item => item.id !== itemId));
  }
  
  // --- Admin Handlers ---
  const handleAdminLogin = (password: string) => {
    if (password === ADMIN_PASSWORD) {
        setIsPasswordModalOpen(false);
        setView('ADMIN');
        return true;
    }
    return false;
  };
  
  const handleAdminInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setAdminFormState(prev => ({ ...prev, [name]: value }));
  };
  
  const handleAdminFormSubmit = () => {
      if(!adminFormState.name || !adminFormState.price || !adminFormState.imageUrlWhite) {
        WebApp.showAlert("Пожалуйста, заполните поля 'Название', 'Цена' и 'URL белой футболки'.");
        return;
      }
      
      const tshirtData = {
            name: adminFormState.name, price: adminFormState.price, ozonUrl: adminFormState.ozonUrl, yandexMarketUrl: adminFormState.yandexMarketUrl,
            colors: [
                { name: 'белый' as const, imageUrl: adminFormState.imageUrlWhite },
                { name: 'черный' as const, imageUrl: adminFormState.imageUrlBlack },
                { name: 'бежевый' as const, imageUrl: adminFormState.imageUrlBeige },
            ].filter(c => c.imageUrl)
      };

      if (editingId !== null) {
          const updatedTshirt: TShirt = { ...tshirtData, id: editingId, overlayUrl: tshirts.find(t=>t.id===editingId)!.overlayUrl };
          setTshirts(prev => prev.map(t => t.id === updatedTshirt.id ? updatedTshirt : t));
      } else {
          const newTshirt: TShirt = { ...tshirtData, id: Date.now(), overlayUrl: "https://i.ibb.co/6y4nL4M/tshirt-overlay.png" };
          setTshirts(prev => [...prev, newTshirt]);
      }
      
      setEditingId(null);
      setAdminFormState(initialAdminFormState);
      WebApp.showAlert(`Футболка "${tshirtData.name}" была успешно ${editingId ? 'обновлена' : 'добавлена'}!`);
  };

  const handleStartEdit = (tshirt: TShirt) => {
      setEditingId(tshirt.id);
      setAdminFormState({
          name: tshirt.name, price: tshirt.price, ozonUrl: tshirt.ozonUrl || '', yandexMarketUrl: tshirt.yandexMarketUrl || '',
          imageUrlWhite: tshirt.colors.find(c => c.name === 'белый')?.imageUrl || '',
          imageUrlBlack: tshirt.colors.find(c => c.name === 'черный')?.imageUrl || '',
          imageUrlBeige: tshirt.colors.find(c => c.name === 'бежевый')?.imageUrl || '',
      });
  };

  const handleDeleteTshirt = (id: number) => {
    WebApp.showConfirm("Вы уверены, что хотите удалить эту футболку?", (confirmed: boolean) => {
        if(confirmed) {
            setTshirts(prev => prev.filter(t => t.id !== id));
        }
    });
  };
  
  // --- Designer Handlers ---
  const handleUpdateDesignerElement = (id: string, newProps: Partial<DesignElement>) => {
    setDesignerElements(prev => prev.map(el => el.id === id ? {...el, ...newProps} : el));
  };
    
  const handleAddDesignerElement = (type: 'text' | 'icon', content: string) => {
    if(type === 'text' && !content.trim()) return;
    const newElement: DesignElement = { id: `el_${Date.now()}`, type, content, x: 100, y: 100, scale: type === 'text' ? 1.5 : 1 };
    setDesignerElements(prev => [...prev, newElement]);
    if(type === 'text') setDesignerTextInput('');
  }
  
  const handleDesignerTryOn = () => {
    WebApp.showAlert("Функция примерки кастомного дизайна в разработке. Будет создана футболка-основа.");
    const customTshirt: TShirt = {
        id: Date.now(), name: 'Мой Дизайн', price: '3499 ₽',
        colors: [{ name: 'белый', imageUrl: designerBaseColor === 'белый' ? 'https://i.ibb.co/sKkLwn7/tshirt-base-white.png' : 'https://i.ibb.co/dKy6b0D/tshirt-base-red.png' }],
        overlayUrl: 'https://i.ibb.co/6y4nL4M/tshirt-overlay.png'
    };
    handleDesignComplete({tshirt: customTshirt, color: customTshirt.colors[0]});
  }


  const renderView = () => {
    switch(view) {
        case 'CATALOG':
            return <CatalogView tshirts={tshirts} onSelect={handleSelectTShirt} onAddToCart={handleAddToCart}/>;
        case 'TRY_ON':
            return selectedTShirtInfo && <TryOnView selectedInfo={selectedTShirtInfo} />;
        case 'ADMIN':
            return <AdminView tshirts={tshirts} formState={adminFormState} editingId={editingId} onInputChange={handleAdminInputChange} onDelete={handleDeleteTshirt} onStartEdit={handleStartEdit} />;
        case 'DESIGNER':
            return <DesignerView baseColor={designerBaseColor} setBaseColor={setDesignerBaseColor} elements={designerElements} textInput={designerTextInput} setTextInput={setDesignerTextInput} onAddElement={handleAddDesignerElement} onUpdateElement={handleUpdateDesignerElement} />;
        default:
            return <CatalogView tshirts={tshirts} onSelect={handleSelectTShirt} onAddToCart={handleAddToCart}/>;
    }
  }

  return (
    <div className="min-h-screen font-sans pb-12">
      <div className="container mx-auto px-4">
        <Header 
            onNavigate={setView} 
            onCartClick={() => setIsCartOpen(true)}
            onAdminClick={() => setIsPasswordModalOpen(true)}
            cartCount={cart.reduce((count, item) => count + item.quantity, 0)}
        />
        {renderView()}
        <CartModal 
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            cart={cart}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemove={handleRemoveFromCart}
        />
        <PasswordModal
            isOpen={isPasswordModalOpen}
            onClose={() => setIsPasswordModalOpen(false)}
            onSubmit={handleAdminLogin}
        />
      </div>
    </div>
  );
}