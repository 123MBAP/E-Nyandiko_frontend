import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import * as sellerApi from '../api/sellerApi';
import * as authApi from '../api/authApi';
import { formatApiError } from '../utils/formatters';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';
import MessageAlert from '@/components/MessageAlert';

export default function ProfilePage() {
    const { user, type, updateUser } = useAuth();
    const isSeller = type === 'SHOP';
    const location = useLocation();
    const requiredProfileCompletion = location.state?.requiredProfileCompletion;

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [savingAccount, setSavingAccount] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [seller, setSeller] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isAccountEditing, setIsAccountEditing] = useState(false);

    const [accountFormData, setAccountFormData] = useState({
        fullName: '',
        phone: '',
        nationalId: '',
        province: '',
        district: '',
        sector: '',
        cell: '',
        village: '',
        noticeableName: '',
        houseName: '',
        floor: ''
    });
    const [accountImageFile, setAccountImageFile] = useState(null);
    const [accountImagePreview, setAccountImagePreview] = useState(null);

    const [formData, setFormData] = useState({
        businessName: '',
        tinNumber: '',
        phone: '',
        whatsapp: '',
        province: '',
        district: '',
        sector: '',
        cell: '',
        village: '',
        noticeableName: '',
        houseName: '',
        floor: ''
    });
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState(null);

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const meRes = await authApi.getMe();
            const me = meRes.data;
            updateUser(me);
            setAccountFormData({
                fullName: me.fullName || '',
                phone: me.phone || '',
                nationalId: me.nationalId || '',
                province: me.province || '',
                district: me.district || '',
                sector: me.sector || '',
                cell: me.cell || '',
                village: me.village || '',
                noticeableName: me.noticeableName || '',
                houseName: me.houseName || '',
                floor: me.floor || ''
            });
            setAccountImagePreview(me.profileImageUrl || null);

            if (isSeller) {
                const res = await sellerApi.getProfile();
                const data = res.data;
                setSeller(data);
                setFormData({
                    businessName: data.businessName || '',
                    tinNumber: data.tinNumber || '',
                    phone: data.phone || '',
                    whatsapp: data.whatsapp || '',
                    province: data.province || '',
                    district: data.district || '',
                    sector: data.sector || '',
                    cell: data.cell || '',
                    village: data.village || '',
                    noticeableName: data.noticeableName || '',
                    houseName: data.houseName || '',
                    floor: data.floor || ''
                });
                if (data.logoUrl) setLogoPreview(data.logoUrl);
            }
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setLoading(false);
        }
    }, [isSeller, updateUser]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    function handleInputChange(e) {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    }

    function handleFileChange(e) {
        const file = e.target.files[0];
        if (file) {
            setLogoFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setLogoPreview(reader.result);
            reader.readAsDataURL(file);
        }
    }

    function handleAccountInputChange(e) {
        const { name, value } = e.target;
        setAccountFormData((prev) => ({ ...prev, [name]: value }));
    }

    function handleAccountFileChange(e) {
        const file = e.target.files[0];
        if (file) {
            setAccountImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setAccountImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    }

    async function handleAccountSubmit(e) {
        e.preventDefault();
        setSavingAccount(true);
        setError(null);
        setSuccess(null);

        try {
            const payload = new FormData();
            Object.entries(accountFormData).forEach(([key, value]) => {
                if (value) payload.append(key, value);
            });
            if (accountImageFile) payload.append('profileImage', accountImageFile);

            const res = await authApi.updateMe(payload);
            const updatedUser = res.data;
            updateUser(updatedUser);
            setAccountFormData({
                fullName: updatedUser.fullName || '',
                phone: updatedUser.phone || '',
                nationalId: updatedUser.nationalId || '',
                province: updatedUser.province || '',
                district: updatedUser.district || '',
                sector: updatedUser.sector || '',
                cell: updatedUser.cell || '',
                village: updatedUser.village || '',
                noticeableName: updatedUser.noticeableName || '',
                houseName: updatedUser.houseName || '',
                floor: updatedUser.floor || ''
            });
            setAccountImagePreview(updatedUser.profileImageUrl || null);
            setAccountImageFile(null);
            setIsAccountEditing(false);
            setSuccess('Account information updated successfully');
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setSavingAccount(false);
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError(null);
        setSuccess(null);

        try {
            const data = new FormData();
            Object.entries(formData).forEach(([key, value]) => {
                if (value) data.append(key, value);
            });
            if (logoFile) {
                data.append('logo', logoFile);
            }

            const res = await sellerApi.updateProfile(data);
            setSeller(res.data);
            setSuccess('Profile updated successfully');
            setIsEditing(false);
            setLogoFile(null);
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Header - Compact */}
                <div className="mb-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-semibold text-gray-900">Profile Settings</h1>
                            <p className="mt-0.5 text-xs text-gray-500">
                                Manage your account and business information
                            </p>
                        </div>

                        
                        {isSeller && !isEditing && !loading && (
                            <button
                                className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors"
                                onClick={() => setIsEditing(true)}
                            >
                                <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                Edit Business Details
                            </button>
                        )}
                    </div>
                </div>

                {/* Profile Completion Warning */}
                {requiredProfileCompletion && (
                    <div className="mb-5 border border-yellow-200 bg-yellow-50 p-4">
                        <div className="flex items-start gap-3">
                            <div className="bg-yellow-100 border border-yellow-200 p-1.5 shrink-0">
                                <svg className="w-4 h-4 text-yellow-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                                </svg>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-semibold text-yellow-800 mb-1">Complete Your Profile</h3>
                                <p className="text-xs text-yellow-700">
                                    Please fill in all profile information to create an agreement.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Error/Success Messages */}
                {error && (
                    <ErrorAlert className="mb-5" message={error} />
                )}

                {success && (
                    <MessageAlert
                        variant="success"
                        className="mb-5"
                        message={success}
                    />
                )}

                {/* Loading State */}
                {loading && (
                    <div className="flex justify-center py-12">
                        <LoadingLogo />
                    </div>
                )}

                {/* Profile Cards Grid */}
                {!loading && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Account Information Card - Minimal */}
                    <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between gap-3">
                            <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                                <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                Account Information
                            </h2>
                            {!isAccountEditing && (
                                <button
                                    type="button"
                                    onClick={() => setIsAccountEditing(true)}
                                    className="inline-flex items-center px-2.5 py-1 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors"
                                >
                                    Edit Account
                                </button>
                            )}
                        </div>

                        {isAccountEditing ? (
                            <form onSubmit={handleAccountSubmit} className="p-4 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="shrink-0">
                                        {(accountImagePreview || user?.profileImageUrl) ? (
                                            <img
                                                src={accountImagePreview || user?.profileImageUrl}
                                                alt="Profile"
                                                className="h-16 w-16 object-cover border border-gray-200 bg-white"
                                            />
                                        ) : (
                                            <div className="h-16 w-16 bg-gray-100 text-gray-700 flex items-center justify-center font-medium border border-gray-200 text-xl">
                                                {(accountFormData.fullName || user?.fullName || '?').charAt(0).toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Profile Image</label>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleAccountFileChange}
                                            className="w-full text-xs text-gray-500 file:mr-2 file:py-1 file:px-2 file:text-xs file:font-medium file:border file:border-gray-300 file:bg-white file:text-gray-700 hover:file:bg-gray-50"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        Full Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="fullName"
                                        value={accountFormData.fullName}
                                        onChange={handleAccountInputChange}
                                        className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                        required
                                    />
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Phone Number</label>
                                        <input
                                            type="tel"
                                            name="phone"
                                            value={accountFormData.phone}
                                            onChange={handleAccountInputChange}
                                            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">National ID</label>
                                        <input
                                            type="text"
                                            name="nationalId"
                                            value={accountFormData.nationalId}
                                            onChange={handleAccountInputChange}
                                            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                        />
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        Location <span className="text-red-500">*</span>
                                    </label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Province *</label>
                                            <input type="text" name="province" value={accountFormData.province} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">District *</label>
                                            <input type="text" name="district" value={accountFormData.district} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Sector *</label>
                                            <input type="text" name="sector" value={accountFormData.sector} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Cell *</label>
                                            <input type="text" name="cell" value={accountFormData.cell} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Village *</label>
                                            <input type="text" name="village" value={accountFormData.village} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Noticeable Name</label>
                                            <input type="text" name="noticeableName" value={accountFormData.noticeableName} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">House Name</label>
                                            <input type="text" name="houseName" value={accountFormData.houseName} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Floor</label>
                                            <input type="text" name="floor" value={accountFormData.floor} onChange={handleAccountInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">Email Address</label>
                                    <input
                                        type="email"
                                        value={user?.email || '-'}
                                        disabled
                                        className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none bg-gray-50 text-gray-500"
                                    />
                                    <p className="text-[10px] text-gray-400 mt-0.5">Email is read-only here.</p>
                                </div>

                                <div className="flex gap-2 pt-2">
                                    <button
                                        type="submit"
                                        disabled={savingAccount}
                                        className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors disabled:opacity-50"
                                    >
                                        {savingAccount ? 'Saving...' : 'Save Account'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsAccountEditing(false);
                                            setAccountImageFile(null);
                                            setAccountImagePreview(user?.profileImageUrl || null);
                                            setAccountFormData({
                                                fullName: user?.fullName || '',
                                                phone: user?.phone || '',
                                                nationalId: user?.nationalId || '',
                                                province: user?.province || '',
                                                district: user?.district || '',
                                                sector: user?.sector || '',
                                                cell: user?.cell || '',
                                                village: user?.village || '',
                                                noticeableName: user?.noticeableName || '',
                                                houseName: user?.houseName || '',
                                                floor: user?.floor || ''
                                            });
                                        }}
                                        disabled={savingAccount}
                                        className="px-3 py-1.5 text-xs font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-4 space-y-3">
                                {(accountImagePreview || user?.profileImageUrl) && (
                                    <div className="mb-3">
                                        <img
                                            src={accountImagePreview || user?.profileImageUrl}
                                            alt="Profile"
                                            className="w-20 h-20 object-cover border border-gray-200 bg-white"
                                        />
                                    </div>
                                )}
                                <div>
                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                        Full Name
                                    </label>
                                    <p className="text-sm font-medium text-gray-900">{user?.fullName || '-'}</p>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                        Email Address
                                    </label>
                                    <p className="text-sm text-gray-900">{user?.email || '-'}</p>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                            Phone Number
                                        </label>
                                        <p className="text-sm text-gray-900">{user?.phone || '-'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                            National ID
                                        </label>
                                        <p className="text-sm text-gray-900">{user?.nationalId || '-'}</p>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                        Location
                                    </label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Province</label>
                                            <p className="text-sm text-gray-900">{user?.province || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">District</label>
                                            <p className="text-sm text-gray-900">{user?.district || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Sector</label>
                                            <p className="text-sm text-gray-900">{user?.sector || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Cell</label>
                                            <p className="text-sm text-gray-900">{user?.cell || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Village</label>
                                            <p className="text-sm text-gray-900">{user?.village || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Noticeable Name</label>
                                            <p className="text-sm text-gray-900">{user?.noticeableName || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">House Name</label>
                                            <p className="text-sm text-gray-900">{user?.houseName || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Floor</label>
                                            <p className="text-sm text-gray-900">{user?.floor || '-'}</p>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                        Type
                                    </label>
                                    <div className="flex flex-wrap gap-1.5">
                                        <span className="inline-flex px-1.5 py-0.5 text-[10px] font-medium border border-gray-200 text-gray-700 bg-gray-50">
                                            {type || '-'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Business Details Card - Minimal (Seller only) */}
                    {isSeller && (
                        <div className="bg-white border border-gray-200 shadow-sm overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                                    <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                    Business Details
                                </h2>
                            </div>

                            {isEditing ? (
                                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Business Brand Name <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            name="businessName"
                                            value={formData.businessName}
                                            onChange={handleInputChange}
                                            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">
                                            TIN Number
                                        </label>
                                        <input
                                            type="text"
                                            name="tinNumber"
                                            value={formData.tinNumber}
                                            onChange={handleInputChange}
                                            className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                Phone Number <span className="text-red-500">*</span>
                                            </label>
                                            <input
                                                type="tel"
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleInputChange}
                                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                WhatsApp Number
                                            </label>
                                            <input
                                                type="tel"
                                                name="whatsapp"
                                                value={formData.whatsapp}
                                                onChange={handleInputChange}
                                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Business Location
                                        </label>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Province *</label>
                                                <input type="text" name="province" value={formData.province} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">District *</label>
                                                <input type="text" name="district" value={formData.district} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Sector *</label>
                                                <input type="text" name="sector" value={formData.sector} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Cell *</label>
                                                <input type="text" name="cell" value={formData.cell} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Village *</label>
                                                <input type="text" name="village" value={formData.village} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Noticeable Name</label>
                                                <input type="text" name="noticeableName" value={formData.noticeableName} onChange={handleInputChange} placeholder="e.g., Downtown" className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">House Name</label>
                                                <input type="text" name="houseName" value={formData.houseName} onChange={handleInputChange} placeholder="e.g., Green Plaza" className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Floor</label>
                                                <input type="text" name="floor" value={formData.floor} onChange={handleInputChange} className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-none focus:outline-none focus:border-gray-500" />
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Business Logo
                                        </label>
                                        {logoPreview && (
                                            <div className="mb-2">
                                                <img
                                                    src={logoPreview}
                                                    alt="Logo Preview"
                                                    className="w-16 h-16 object-contain border border-gray-200 bg-white p-1"
                                                />
                                            </div>
                                        )}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileChange}
                                            className="w-full text-xs text-gray-500 file:mr-2 file:py-1 file:px-2 file:text-xs file:font-medium file:border file:border-gray-300 file:bg-white file:text-gray-700 hover:file:bg-gray-50"
                                        />
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-none hover:bg-gray-800 transition-colors disabled:opacity-50"
                                        >
                                            {saving ? 'Saving...' : 'Save Changes'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setIsEditing(false)}
                                            disabled={saving}
                                            className="px-3 py-1.5 text-xs font-medium border border-gray-300 text-gray-700 rounded-none hover:bg-gray-50 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="p-4 space-y-3">
                                    {seller?.logoUrl && (
                                        <div className="mb-3">
                                            <img
                                                src={seller.logoUrl}
                                                alt="Business Logo"
                                                className="w-16 h-16 object-contain border border-gray-200 bg-white p-1"
                                            />
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                            Business Name
                                        </label>
                                        <p className="text-sm font-medium text-gray-900">{seller?.businessName || '-'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                            TIN Number
                                        </label>
                                        <p className="text-sm text-gray-900">{seller?.tinNumber || '-'}</p>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                                Phone
                                            </label>
                                            <p className="text-sm text-gray-900">{seller?.phone || '-'}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                                WhatsApp
                                            </label>
                                            <p className="text-sm text-gray-900">{seller?.whatsapp || '-'}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">
                                            Location
                                        </label>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Province</label>
                                                <p className="text-sm text-gray-900">{seller?.province || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">District</label>
                                                <p className="text-sm text-gray-900">{seller?.district || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Sector</label>
                                                <p className="text-sm text-gray-900">{seller?.sector || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Cell</label>
                                                <p className="text-sm text-gray-900">{seller?.cell || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Village</label>
                                                <p className="text-sm text-gray-900">{seller?.village || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Noticeable Name</label>
                                                <p className="text-sm text-gray-900">{seller?.noticeableName || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">House Name</label>
                                                <p className="text-sm text-gray-900">{seller?.houseName || '-'}</p>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-medium text-gray-400 mb-0.5">Floor</label>
                                                <p className="text-sm text-gray-900">{seller?.floor || '-'}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                )}
            </div>
        </div>
    );
}