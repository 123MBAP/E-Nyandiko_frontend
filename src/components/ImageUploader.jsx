import React, { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export default function ImageUploader({
    images,
    setImages,
    imagePreviews,
    setImagePreviews,
    maxImages = 5,
    label = "Images",
    multiple = true,
    allowCamera = false,
    capture = 'environment',
    uploadText,
    cameraText
}) {
    const { t } = useTranslation();
    const finalUploadText = uploadText || t('components.imageUploader.uploadText', 'Upload images');
    const finalCameraText = cameraText || t('components.imageUploader.cameraText', 'Take photo');
    // Cleanup object URLs on unmount to prevent memory leaks
    useEffect(() => {
        return () => {
            imagePreviews.forEach(url => URL.revokeObjectURL(url));
        };
    }, [imagePreviews]);

    const [showCamera, setShowCamera] = useState(false);
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [cameraError, setCameraError] = useState('');

    useEffect(() => {
        if (showCamera) {
            navigator.mediaDevices.getUserMedia({ video: { facingMode: capture } })
                .then(stream => {
                    streamRef.current = stream;
                    if (videoRef.current) {
                        videoRef.current.srcObject = stream;
                        videoRef.current.play().catch(e => console.error("Video play error", e));
                    }
                })
                .catch(err => {
                    console.error("Camera access denied or unavailable", err);
                    setCameraError(t('components.imageUploader.cameraError', 'Camera access denied or unavailable.'));
                });
        } else {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
        }
        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
        };
    }, [showCamera, capture]);

    function handleCapturePhoto() {
        if (!videoRef.current) return;
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(blob => {
            if (!blob) return;
            const file = new File([blob], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' });

            const newFiles = maxImages === 1 ? [file] : [...images, file].slice(0, maxImages);
            setImages(newFiles);

            imagePreviews.forEach(url => URL.revokeObjectURL(url));
            setImagePreviews(newFiles.map(f => URL.createObjectURL(f)));

            setShowCamera(false);
        }, 'image/jpeg', 0.9);
    }

    function handleImageChange(e) {
        // If appending instead of replacing:
        // const currentFiles = [...images];
        // const newFiles = Array.from(e.target.files || []);
        // const allowedNewFiles = newFiles.slice(0, maxImages - currentFiles.length);
        // ... but the original code replaces all images on select.
        const files = Array.from(e.target.files || []).slice(0, maxImages);
        setImages(files);

        // Revoke old previews
        imagePreviews.forEach(url => URL.revokeObjectURL(url));

        // Create new preview URLs
        const previews = files.map(file => URL.createObjectURL(file));
        setImagePreviews(previews);
    }

    function removeImage(index) {
        const newImages = [...images];
        newImages.splice(index, 1);
        setImages(newImages);

        const newPreviews = [...imagePreviews];
        URL.revokeObjectURL(newPreviews[index]);
        newPreviews.splice(index, 1);
        setImagePreviews(newPreviews);
    }

    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
                {label} <span className="text-gray-400 text-xs font-normal">({t('components.imageUploader.max', 'Max')} {maxImages})</span>
            </label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-blue-400 transition-colors">
                <div className="space-y-1 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                        <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex justify-center flex-wrap gap-x-3 gap-y-2 text-sm text-gray-600">
                        <label
                            htmlFor={`file-upload-${label.replace(/\s+/g, '-')}`}
                            className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none"
                        >
                            <span>{finalUploadText}</span>
                            <input
                                id={`file-upload-${label.replace(/\s+/g, '-')}`}
                                name={`file-upload-${label.replace(/\s+/g, '-')}`}
                                type="file"
                                multiple={multiple}
                                accept="image/*"
                                className="sr-only"
                                onChange={handleImageChange}
                            />
                        </label>

                        {allowCamera && (
                            <button
                                type="button"
                                onClick={() => {
                                    setCameraError('');
                                    setShowCamera(true);
                                }}
                                className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none"
                            >
                                <span>{finalCameraText}</span>
                            </button>
                        )}

                        <p className="w-full text-xs text-gray-500">{t('components.imageUploader.dragDrop', 'or drag and drop')}</p>
                    </div>
                    <p className="text-xs text-gray-500">
                        {t('components.imageUploader.formatNote', 'PNG, JPG, GIF up to 10MB each')}
                    </p>
                </div>
            </div>

            {/* Image Previews */}
            {imagePreviews && imagePreviews.length > 0 && (
                <div className="mt-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">{t('components.imageUploader.selectedImages', 'Selected Images:')}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {imagePreviews.map((preview, index) => (
                            <div key={index} className="relative group">
                                <img
                                    src={preview}
                                    alt={`Preview ${index + 1}`}
                                    className="w-full h-24 object-cover rounded-lg border border-gray-200"
                                />
                                <button
                                    type="button"
                                    onClick={() => removeImage(index)}
                                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Camera Modal */}
            {showCamera && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden">
                        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="text-lg font-semibold text-gray-800">{t('components.imageUploader.takePhoto', 'Take a Photo')}</h3>
                            <button
                                onClick={() => {
                                    setShowCamera(false);
                                    setCameraError('');
                                }}
                                className="text-gray-500 hover:text-gray-800 p-1"
                            >
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-4 bg-black flex justify-center items-center relative" style={{ minHeight: '300px' }}>
                            {cameraError ? (
                                <p className="text-red-400 text-center">{cameraError}</p>
                            ) : (
                                <video
                                    ref={videoRef}
                                    className="w-full max-h-[60vh] object-contain bg-black rounded"
                                    playsInline
                                    autoPlay
                                    muted
                                ></video>
                            )}
                        </div>
                        <div className="p-4 border-t flex justify-end gap-3 bg-gray-50">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowCamera(false);
                                    setCameraError('');
                                }}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors font-medium"
                            >
                                {t('components.imageUploader.cancel', 'Cancel')}
                            </button>
                            {!cameraError && (
                                <button
                                    type="button"
                                    onClick={handleCapturePhoto}
                                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
                                >
                                    {t('components.imageUploader.capturePhoto', 'Capture Photo')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
