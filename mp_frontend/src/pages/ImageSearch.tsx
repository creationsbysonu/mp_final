import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CheckCircle, Search, RefreshCw, X, Upload, Image } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';

interface Product {
  id: number;
  name: string;
  price: number;
  image: string;
  sku: string;
  stock: number;
  category_name: string;
  similarity?: number;
}

export default function ImageSearch() {
  const navigate = useNavigate();

  const [searchImage, setSearchImage] = useState<File | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraMode, setCameraMode] = useState<'environment' | 'user'>('environment');
  const [imageCaptured, setImageCaptured] = useState(false);
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initCamera = async () => {
    try {
      stopCamera();
      const constraints = {
        video: { facingMode: cameraMode, width: { ideal: 1920 }, height: { ideal: 1080 } }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert(`Could not access camera: ${err}`);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      const width = videoRef.current.videoWidth;
      const height = videoRef.current.videoHeight;
      canvasRef.current.width = width;
      canvasRef.current.height = height;

      if (cameraMode === 'user') {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(videoRef.current, 0, 0, width, height);

      if (cameraMode === 'user') ctx.setTransform(1, 0, 0, 1, 0, 0);

      canvasRef.current.toBlob((blob) => {
        if (blob) {
          setCapturedImageUrl(URL.createObjectURL(blob));
          setImageCaptured(true);
          // Don't set searchImage here yet - wait for user confirmation "Use Photo"
        }
      }, 'image/jpeg', 0.9);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setSearchImage(e.target.files[0]);
      setShowCameraModal(false);
      setImageCaptured(false);
      if (capturedImageUrl) URL.revokeObjectURL(capturedImageUrl);
      setCapturedImageUrl(null);
    }
  };

  // Handle the actual image search API call and navigate with results
  const handleImageSearch = async () => {
    if (!searchImage) return;

    setLoading(true);
    const formData = new FormData();
    formData.append("file", searchImage);

    try {
      // 1) Call your FastAPI image search endpoint to get matched SKUs
      const fastApiResponse = await axios.post(
        "http://localhost:8001/search-image/",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      const matchedResults = fastApiResponse.data.results; // Adjust if key is different
      if (!matchedResults || matchedResults.length === 0) {
        alert("No similar products found.");
        setLoading(false);
        return;
      }

      const skuList = matchedResults.map((item: { sku: string }) => item.sku);

      // 2) Call your Django backend API to get detailed product info by SKU list
      const djangoResponse = await axios.post(
        "http://localhost:8000/api/products/by-skus/",
        { skus: skuList }
      );

      const products: Product[] = djangoResponse.data;

      // 3) Merge similarity info with products (optional)
      const mergedResults = products.map(product => {
        const match = matchedResults.find((m: { sku: string }) => m.sku === String(product.sku));
        return { ...product, similarity: match?.similarity ?? null };
      });

      if (mergedResults.length === 0) {
        alert("No similar products found.");
        setLoading(false);
        return;
      }

      // 4) Navigate to search-results page passing merged results
      navigate("/search-results", {
        state: { results: mergedResults, searchType: "image" }
      });

    } catch (error) {
      console.error("Image search error:", error);
      alert("Image search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // When user clicks "Use Photo", set captured image as search image and close modal
  const handleUsePhoto = () => {
    if (!capturedImageUrl) return;
    fetch(capturedImageUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], 'capture.jpg', { type: 'image/jpeg', lastModified: Date.now() });
        setSearchImage(file);
        setShowCameraModal(false);
        setImageCaptured(false);
        setCapturedImageUrl(null);
      });
  };

  const handleRetake = () => {
    setImageCaptured(false);
    setCapturedImageUrl(null);
    initCamera();
  };

  useEffect(() => {
    if (showCameraModal) {
      initCamera();
    } else {
      stopCamera();
      setImageCaptured(false);
      if (capturedImageUrl) URL.revokeObjectURL(capturedImageUrl);
      setCapturedImageUrl(null);
    }
    return () => stopCamera();
  }, [showCameraModal, cameraMode]);

  return (
    <>
      <Navbar />
      <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-6 sm:p-12">
        <div className="w-full max-w-5xl mx-auto">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-12 text-center"
          >
            <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white mb-4 leading-tight">
              Find Anything Using Just an Image
            </h1>
            <p className="text-lg text-gray-700 dark:text-gray-300 max-w-xl mx-auto">
              Our AI-powered Visual Transformer technology helps you search and shop effortlessly. Snap it, upload it, and discover exactly what you're looking for.
            </p>
          </motion.header>

          {/* Search Card */}
          <motion.section
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 p-8 flex flex-col items-center"
          >
            <div className="flex flex-col items-center mb-8">
              <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full p-4 mb-6 shadow-lg">
                <Search className="text-white w-12 h-12" />
              </div>
              <h2 className="text-3xl font-semibold text-gray-900 dark:text-white mb-2">Visual Search</h2>
              <p className="text-center max-w-md text-gray-600 dark:text-gray-300">
                Upload an image or capture one to find similar products instantly.
              </p>
            </div>

            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* Preview Area */}
            {searchImage && !showCameraModal ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center gap-6 mb-8"
              >
                <div className="flex items-center gap-3 px-4 py-2 bg-green-100 dark:bg-green-900/40 rounded-xl shadow-md">
                  <CheckCircle className="text-green-600 dark:text-green-400" size={24} />
                  <span className="font-medium text-green-800 dark:text-green-300">{searchImage.name}</span>
                </div>
                <div className="relative w-48 h-48 rounded-3xl overflow-hidden border-4 border-dashed border-green-500 shadow-lg">
                  <img
                    src={URL.createObjectURL(searchImage)}
                    alt="Uploaded preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              </motion.div>
            ) : (
              !showCameraModal && (
                <div className="flex justify-center mb-8">
                  <div className="w-48 h-48 rounded-3xl border-4 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
                    <Image className="text-gray-400 dark:text-gray-600 w-14 h-14" />
                  </div>
                </div>
              )
            )}

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-6 w-full max-w-md justify-center mb-6">
              <motion.button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-3 px-8 py-4 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg hover:shadow-xl hover:from-indigo-700 hover:to-indigo-800 transition"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Upload size={20} /> Upload Image
              </motion.button>
              <motion.button
                onClick={() => setShowCameraModal(true)}
                className="flex items-center justify-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-600 to-purple-700 text-white shadow-lg hover:shadow-xl hover:from-purple-700 hover:to-purple-800 transition"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                style={{ fontSize: '0.875rem' }} // smaller button text
              >
                <Camera size={18} /> Open Camera
              </motion.button>
            </div>

            {/* Search Button */}
            <motion.button
              onClick={handleImageSearch}
              disabled={!searchImage || loading}
              className={`w-full max-w-md flex items-center justify-center gap-3 px-8 py-4 rounded-full text-white shadow-lg transition ${
                searchImage
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 hover:shadow-xl"
                  : "bg-gray-300 dark:bg-gray-700 cursor-not-allowed"
              }`}
              whileHover={searchImage ? { scale: 1.05 } : {}}
              whileTap={searchImage ? { scale: 0.95 } : {}}
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-6 w-6 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Searching...
                </>
              ) : (
                <>
                  <Search size={20} /> Find Similar Products
                </>
              )}
            </motion.button>
          </motion.section>

          {/* Features Section */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
            {[
              {
                title: "AI-Powered Search",
                description: "Our advanced algorithms find visually similar products with high accuracy",
                icon: <Search className="w-10 h-10 text-indigo-600" />
              },
              {
                title: "Instant Results",
                description: "Get product matches in seconds with detailed information",
                icon: <RefreshCw className="w-10 h-10 text-purple-600" />
              },
              {
                title: "Easy to Use",
                description: "Simply snap or upload a photo to start your search",
                icon: <Camera className="w-10 h-10 text-pink-600" />
              }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.15 }}
                className="bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-gray-700 flex flex-col gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-indigo-100 dark:bg-indigo-900/40 p-3 rounded-xl">
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{feature.title}</h3>
                </div>
                <p className="text-gray-700 dark:text-gray-300">{feature.description}</p>
              </motion.div>
            ))}
          </section>
        </div>

        {/* Camera Modal */}
        <AnimatePresence>
          {showCameraModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/90 flex items-center justify-center p-6 z-50"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                className="bg-gray-900 rounded-3xl overflow-hidden shadow-2xl w-full max-w-3xl"
              >
                <div className="p-4 bg-gray-800 flex justify-between items-center">
                  <h3 className="text-lg font-bold text-white">Camera</h3>
                  <button
                    onClick={() => setShowCameraModal(false)}
                    className="text-gray-400 hover:text-white"
                    aria-label="Close camera modal"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="relative">
                  {!imageCaptured ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className={`w-full h-auto ${cameraMode === 'user' ? 'scale-x-[-1]' : ''} rounded-b-3xl`}
                      />
                      <div className="absolute inset-0 flex items-end justify-center pb-10">
                        <motion.button
                          onClick={capturePhoto}
                          className="w-12 h-12 rounded-full bg-white border-4 border-gray-300 flex items-center justify-center shadow-lg"
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          aria-label="Capture Photo"
                        >
                          <div className="w-8 h-8 rounded-full bg-red-600" />
                        </motion.button>
                      </div>
                    </>
                  ) : (
                    <>
                      {capturedImageUrl && (
                        <div className="relative rounded-b-3xl overflow-hidden">
                          <img
                            src={capturedImageUrl}
                            alt="Captured"
                            className="w-full h-auto"
                          />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <span className="text-white text-2xl font-bold bg-black/60 px-6 py-3 rounded-xl">
                              Image Captured
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  <canvas ref={canvasRef} className="hidden" />
                </div>

                <div className="p-4 bg-gray-800 flex justify-between items-center gap-4">
                  <motion.button
                    onClick={() => setCameraMode(prev => (prev === 'user' ? 'environment' : 'user'))}
                    className="px-5 py-3 bg-gray-700 text-white rounded-xl flex items-center gap-3 hover:bg-gray-600"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <RefreshCw size={20} />
                    Flip Camera
                  </motion.button>
                                          
                    {imageCaptured ? (
                    <div className="flex gap-4">
                      <motion.button
                        onClick={handleRetake}
                        className="px-5 py-3 bg-gray-700 text-white rounded-xl flex items-center gap-3 hover:bg-gray-600"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        Retake
                      </motion.button>
                      <motion.button
                        onClick={handleUsePhoto}
                        className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl flex items-center gap-3 hover:from-emerald-700 hover:to-teal-700"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Search size={20} /> Use Photo
                      </motion.button>
                    </div>
                  ) : (
                    <motion.button
                      onClick={() => setShowCameraModal(false)}
                      className="px-5 py-3 bg-gray-700 text-white rounded-xl hover:bg-gray-600"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      Cancel
                    </motion.button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      <Footer />
      </main>
    </>
  );
}