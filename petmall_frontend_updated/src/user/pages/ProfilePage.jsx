import { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import {
  User, Mail, Phone, MapPin, Save, Wallet, Camera, Lock, Eye, EyeOff, Pencil, Check, X
} from 'lucide-react';
import { user_update_profile, change_password, getStored } from '@/user/api/userApi';
import { getMe, getCountries, petmallImage } from '@/user/api/petmallApi';

const NAVY = '#0B0B2B';

const pageStyles = `
  @keyframes pfShimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
  .pf-shimmer {
    background: linear-gradient(90deg, #eceaf6 0%, #f7f6fc 50%, #eceaf6 100%);
    background-size: 200% 100%;
    animation: pfShimmer 1.5s infinite linear;
  }
  @keyframes pfFadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  .pf-fade-up { animation: pfFadeUp .55s cubic-bezier(.2,.7,.2,1) both; }
`;

const formatUSD = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0.00';
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const getStrength = (pw) => {
  if (!pw || pw.length < 6) return { score: 0 };
  let s = 1;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s };
};
const STRENGTH_COLORS = ['bg-gray-200', 'bg-red-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'];

const isTrue = (v) => v === true || v === 'true' || v === 1 || v === '1';

const getInitials = (fname, lname) =>
  `${(fname || '').trim().charAt(0)}${(lname || '').trim().charAt(0)}`.toUpperCase();

// local preview > server image > initials
const Avatar = ({ imageUrl, initials }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [imageUrl]);

  if (!imageUrl || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-orange-100">
        {initials ? (
          <span className="text-4xl font-extrabold text-orange-500 sm:text-5xl">{initials}</span>
        ) : (
          <User className="h-12 w-12 text-orange-400" />
        )}
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt="Profile"
      className="h-full w-full object-cover"
      onError={() => setFailed(true)}
    />
  );
};

const FieldLabel = ({ children, required }) => (
  <label className="mb-1.5 block text-[13px] font-bold text-gray-700">
    {children} {required && <span className="text-red-500">*</span>}
  </label>
);

const ProfilePage = () => {
  const user = getStored('user');
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    fname: '',
    lname: '',
    email: '',
    phone: '',
    address: '',
    referral_code: '',
    postal_code: '',
  });
  // India (OTP country) ke user ka pin nahi hota -> pin field hide. Baaki countries me dikhao + update allowed.
  const [showPostal, setShowPostal] = useState(false);
  const [postalRequired, setPostalRequired] = useState(true);
  const [otpUser, setOtpUser] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // IMAGE STATES
  const [avatarFile, setAvatarFile] = useState(null);
  const [serverImageUrl, setServerImageUrl] = useState('');
  const [localPreview, setLocalPreview] = useState(''); // abhi select ki hui file ka blob

  const [passwordData, setPasswordData] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState({ old: false, new: false, confirm: false });

  const getUserId = () => user?.id || user?._id || user?.user_id || '';

  useEffect(() => {
    fetchProfile();
  }, []);

  // blob URL leak na ho
  useEffect(() => () => localPreview && URL.revokeObjectURL(localPreview), [localPreview]);

  async function fetchProfile() {
    try {
      // PetMall backend: GET /auth/me (token ke saath)
      const u = await getMe();
      if (!u) return;
      // Country rules (meta API): otpLogin => India type (pin nahi), postalRequired => pin zaroori
      const countries = await getCountries().catch(() => []);
      const c = countries.find((x) => x.code === u.country);
      const isOtp = c ? !!c.otpLogin : u.country === 'IN';
      const needsPostal = c ? !!c.postalRequired : true;
      setOtpUser(isOtp);
      setPostalRequired(needsPostal);
      setShowPostal(!isOtp && needsPostal);

      const data = {
        fname: u.firstName,
        lname: u.lastName,
        email: u.email,
        mobile: u.phone,
        address: u.serviceAddress || '',
        wallet: 0,
        referral_code: u.referralCode,
        verify_otp: u.status === 'active' ? 1 : 0,
        profile_image: u.profileImage || '',
        modify_at: Date.now(),
      };
      const profile = {
        fname: data.fname || '',
        lname: data.lname || '',
        email: data.email || '',
        phone: data.mobile || '',
        address: data.address || '',
        referral_code: data.referral_code || '',
        postal_code: u.postalCode || '',
      };

      setFormData(profile);
      setIsVerified(isTrue(data.verify_otp));
      setWalletBalance(parseFloat(data.wallet) || 0);

      const url = petmallImage(data.profile_image);
      // ?v= cache-buster: upload ke baad nayi image turant dikhe
      setServerImageUrl(url ? `${url}?v=${data.modify_at}` : '');

      // Header `user.name` padhta hai, isliye stored user sync rakho
      localStorage.setItem(
        'user',
        JSON.stringify({
          ...user,
          name: `${profile.fname} ${profile.lname}`.trim(),
          email: profile.email,
          phone: profile.phone,
          address: profile.address,
        }),
      );
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Image select karne par sirf preview dikhao; upload "Update" dabane par hota hai
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return Swal.fire({ icon: 'warning', title: 'Invalid File', text: 'Please select an image file.' });
    }
    if (file.size > 5 * 1024 * 1024) {
      return Swal.fire({ icon: 'warning', title: 'Image Too Large', text: 'Image size must be under 5 MB.' });
    }

    setAvatarFile(file);
    setLocalPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!isEditing || isSaving) return;

    // Phone India (OTP) users ke liye zaroori; baaki countries me optional
    if (!formData.fname.trim() || !formData.email.trim() || (otpUser && !formData.phone.trim())) {
      return Swal.fire({ icon: 'warning', title: 'Missing Fields', text: otpUser ? 'First name, email and phone are required.' : 'First name and email are required.' });
    }
    if (showPostal && postalRequired && !formData.postal_code.trim()) {
      return Swal.fire({ icon: 'warning', title: 'Missing Fields', text: 'Postal code is required.' });
    }

    setIsSaving(true);
    try {
      const payload = new FormData();
      payload.append('firstName', formData.fname.trim());
      payload.append('lastName', formData.lname.trim());
      payload.append('email', formData.email.trim());
      if (formData.phone.trim()) payload.append('phone', formData.phone.trim());
      payload.append('serviceAddress', formData.address.trim());
      // Pin sirf non-India users ka bhejna hai (India me backend 422 deta hai)
      if (showPostal) payload.append('postalCode', formData.postal_code.trim());
      if (avatarFile) payload.append('image', avatarFile);

      const response = await user_update_profile(payload);

      if (isTrue(response?.result)) {
        Swal.fire({ icon: 'success', title: 'Profile Updated!', showConfirmButton: false, timer: 2000 });
        setIsEditing(false);
        setAvatarFile(null);
        await fetchProfile(); // server se nayi image/naam
        setLocalPreview('');
      } else {
        Swal.fire({ icon: 'error', title: 'Update Failed!', text: response?.msg || 'Please try again.' });
      }
    } catch (error) {
      console.error('Update Error:', error);
      Swal.fire({ icon: 'error', title: 'Update Failed!', text: 'Something went wrong.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setAvatarFile(null);
    setLocalPreview('');
    fetchProfile();
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordData.old_password || !passwordData.new_password || !passwordData.confirm_password) {
      return Swal.fire({ icon: 'warning', title: 'Missing Fields', text: 'Please fill in all the password fields.' });
    }
    if (passwordData.new_password !== passwordData.confirm_password) {
      return Swal.fire({ icon: 'error', title: 'Passwords Do Not Match', text: 'New password and confirm password must be the same.' });
    }
    
    setIsChangingPassword(true);
    try {
      const userId = getUserId();
      const response = await change_password({
        user_id: userId,
        old_password: passwordData.old_password,
        new_password: passwordData.new_password,
        confirm_password: passwordData.confirm_password,
      });
      if (isTrue(response?.result)) {
        Swal.fire({ icon: 'success', title: 'Password Changed!', showConfirmButton: false, timer: 2000 });
        setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
      } else {
        Swal.fire({ icon: 'error', title: 'Change Failed!', text: response?.msg || 'Check your old password.' });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error!', text: 'Something went wrong.' });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const fullName = `${formData.fname} ${formData.lname}`.trim();
  const initials = getInitials(formData.fname, formData.lname);
  const strength = getStrength(passwordData.new_password);
  const inputClass = `w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm font-medium text-gray-800 outline-none transition focus:ring-4 focus:ring-orange-400/10 disabled:bg-gray-50/80 disabled:text-gray-500 disabled:cursor-not-allowed`;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F7FD] flex flex-col">
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
           <div className="h-[200px] w-full rounded-3xl pf-shimmer mb-8" />
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
             <div className="h-[500px] rounded-3xl pf-shimmer col-span-2" />
             <div className="h-[500px] rounded-3xl pf-shimmer" />
           </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7FD] flex flex-col font-sans">
      <style>{pageStyles}</style>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        
        {/* TOP BANNER */}
        <div className="pf-fade-up relative mb-8 flex flex-col items-center gap-6 overflow-hidden rounded-[2rem] bg-gradient-to-r from-orange-50 to-orange-100 p-6 sm:flex-row sm:p-8">
          <div className="relative z-10 h-32 w-32 flex-shrink-0 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg sm:h-40 sm:w-40">
            <Avatar imageUrl={localPreview || serverImageUrl} initials={initials} />
            
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageChange} 
              accept="image/*" 
              className="hidden" 
            />
            
            {isEditing && (
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white shadow-md hover:bg-orange-600 transition-transform hover:scale-105"
              >
                 <Camera className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="relative z-10 flex-1 text-center sm:text-left">
            <div className="flex items-center justify-center gap-2 sm:justify-start">
              {fullName && <h1 className="text-3xl font-extrabold" style={{ color: NAVY }}>{fullName}</h1>}
              {isVerified && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-white" title="Verified">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>
            
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-gray-700 sm:justify-start">
              {formData.email && <span className="flex items-center gap-1.5"><Mail className="h-4 w-4 text-gray-500" /> {formData.email}</span>}
              {formData.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4 text-gray-500" /> {formData.phone}</span>}
              {formData.address && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-gray-500" /> {formData.address}</span>}
            </div>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 xl:gap-8">
          
          {/* LEFT COLUMN (Form) */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="pf-fade-up rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              
              <div className="mb-8 flex flex-col items-start justify-between gap-4 border-b border-gray-100 pb-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-500">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold" style={{ color: NAVY }}>Personal Information</h2>
                    <p className="text-xs text-gray-500">Update your personal information</p>
                  </div>
                </div>
                
                {!isEditing ? (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-5 py-2.5 text-sm font-bold text-orange-600 transition-all hover:bg-orange-100 active:scale-95"
                  >
                    <Pencil className="h-4 w-4" /> Edit Info
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCancelEdit}
                      className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-600 transition-all hover:bg-gray-50 active:scale-95"
                    >
                      <X className="h-4 w-4" /> Cancel
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-orange-600 active:scale-95 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" /> {isSaving ? 'Saving...' : 'Update'}
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleSave} className="flex flex-col gap-6">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>First Name</FieldLabel>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input type="text" name="fname" value={formData.fname} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <FieldLabel>Last Name</FieldLabel>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input type="text" name="lname" value={formData.lname} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Email Address</FieldLabel>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input type="email" name="email" value={formData.email} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <FieldLabel required>Phone Number</FieldLabel>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <FieldLabel>Referral Code</FieldLabel>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input 
                        type="text" 
                        name="referral_code" 
                        value={formData.referral_code} 
                        readOnly 
                        className={`${inputClass} bg-gray-100 cursor-pointer`}
                        onClick={(e) => {
                          if (!formData.referral_code) return;
                          e.target.select();
                          navigator.clipboard.writeText(formData.referral_code);
                          Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Copied!', showConfirmButton: false, timer: 1500 });
                        }}
                      />
                    </div>
                  </div>

                  {showPostal && (
                    <div>
                      <FieldLabel required={postalRequired}>Postal Code</FieldLabel>
                      <div className="relative">
                        <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                        <input type="text" name="postal_code" value={formData.postal_code} onChange={handleInputChange} disabled={!isEditing} maxLength={12} className={inputClass} />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                   <FieldLabel>Service Address</FieldLabel>
                   <textarea name="address" value={formData.address} onChange={handleInputChange} disabled={!isEditing} rows={3} className={`${inputClass} resize-none`} />
                </div>
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="flex flex-col gap-6">
            <div className="pf-fade-up rounded-3xl bg-gradient-to-br from-orange-50 to-orange-100 p-6 shadow-sm border border-orange-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-md">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold" style={{ color: NAVY }}>Wallet Balance</h3>
                </div>              
              </div>

              <div className="mt-4">
                <h2 className="text-3xl font-extrabold flex items-baseline gap-1" style={{ color: NAVY }}>
                  <span className="text-xl text-orange-500">$</span> {formatUSD(walletBalance)}
                </h2>
                <p className="text-xs font-medium text-gray-600 mt-1">Use your wallet for bookings & services</p>
              </div>
            </div>

            {/* India (OTP login) users ka password hota hi nahi -> Change Password hide */}
            {!otpUser && (
            <div className="pf-fade-up rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold" style={{ color: NAVY }}>Change Password</h3>
                  <p className="text-xs text-gray-500">Keep your account secure</p>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                {[
                  { key: 'old', field: 'old_password', placeholder: 'Current Password' },
                  { key: 'new', field: 'new_password', placeholder: 'New Password' },
                  { key: 'confirm', field: 'confirm_password', placeholder: 'Confirm New Password' },
                ].map((f) => (
                  <div key={f.key}>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input
                        type={showPasswords[f.key] ? 'text' : 'password'}
                        name={f.field}
                        value={passwordData[f.field]}
                        onChange={(e) => setPasswordData((prev) => ({ ...prev, [f.field]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50/50 py-3 pl-10 pr-10 text-sm font-medium text-gray-800 outline-none transition focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-400/10"
                      />
                      <button type="button" onClick={() => togglePasswordVisibility(f.key)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showPasswords[f.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {f.key === 'new' && passwordData.new_password && (
                      <div className="mt-1.5 flex gap-1">
                         {[1,2,3,4].map(n => <span key={n} className={`h-1 flex-1 rounded-full ${strength.score >= n ? STRENGTH_COLORS[strength.score] : 'bg-gray-200'}`} />)}
                      </div>
                    )}
                  </div>
                ))}
                <button type="submit" disabled={isChangingPassword} className="mt-2 w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-md transition hover:bg-orange-600 active:scale-95 disabled:opacity-50">
                  {isChangingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;

// import { useState, useEffect, useRef } from 'react';
// import Swal from 'sweetalert2';
// import {
//   User, Mail, Phone, MapPin, Save, Wallet, Camera, Lock, Eye, EyeOff, Pencil, Check, X
// } from 'lucide-react';
// import { getProfile, user_update_profile, change_password, getStored, IMAGE_BASE_URL } from '@/user/api/userApi';

// const NAVY = '#0B0B2B';

// const pageStyles = `
//   @keyframes pfShimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
//   .pf-shimmer {
//     background: linear-gradient(90deg, #eceaf6 0%, #f7f6fc 50%, #eceaf6 100%);
//     background-size: 200% 100%;
//     animation: pfShimmer 1.5s infinite linear;
//   }
//   @keyframes pfFadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
//   .pf-fade-up { animation: pfFadeUp .55s cubic-bezier(.2,.7,.2,1) both; }
// `;

// const formatUSD = (n) => {
//   const v = Number(n);
//   if (!Number.isFinite(v)) return '0.00';
//   return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// };

// const getStrength = (pw) => {
//   if (!pw || pw.length < 6) return { score: 0 };
//   let s = 1;
//   if (pw.length >= 10) s++;
//   if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
//   if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
//   return { score: s };
// };
// const STRENGTH_COLORS = ['bg-gray-200', 'bg-red-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'];

// const isTrue = (v) => v === true || v === 'true' || v === 1 || v === '1';

// // Server ka placeholder (default_user_img.png) real image nahi hai -> initials dikhao
// const isRealImage = (name) => !!name && !/^default/i.test(String(name));


// // Image base: .env (public URL) pehle. API ka `path` LAN IP (192.168.x.x) hota hai, browser mein nahi khulta.
// const buildImageUrl = (name, apiPath) => {
//   if (!isRealImage(name)) return '';
//   if (/^https?:\/\//i.test(name)) return name;
//   const base = String(IMAGE_BASE_URL || apiPath || '').replace(/\/+$/, '');
//   return base ? `${base}/${String(name).replace(/^\/+/, '')}` : '';
// };

// const getInitials = (fname, lname) =>
//   `${(fname || '').trim().charAt(0)}${(lname || '').trim().charAt(0)}`.toUpperCase();

// // local preview > server image > initials
// const Avatar = ({ imageUrl, initials }) => {
//   const [failed, setFailed] = useState(false);
//   useEffect(() => setFailed(false), [imageUrl]);

//   if (!imageUrl || failed) {
//     return (
//       <div className="flex h-full w-full items-center justify-center bg-orange-100">
//         {initials ? (
//           <span className="text-4xl font-extrabold text-orange-500 sm:text-5xl">{initials}</span>
//         ) : (
//           <User className="h-12 w-12 text-orange-400" />
//         )}
//       </div>
//     );
//   }

//   return (
//     <img
//       src={imageUrl}
//       alt="Profile"
//       className="h-full w-full object-cover"
//       onError={() => setFailed(true)}
//     />
//   );
// };

// const FieldLabel = ({ children, required }) => (
//   <label className="mb-1.5 block text-[13px] font-bold text-gray-700">
//     {children} {required && <span className="text-red-500">*</span>}
//   </label>
// );

// const ProfilePage = () => {
//   const user = getStored('user');
//   const fileInputRef = useRef(null);

//   const [formData, setFormData] = useState({
//     fname: '',
//     lname: '',
//     email: '',
//     phone: '',
//     address: '',
//     referral_code: '',
//   });
//   const [isVerified, setIsVerified] = useState(false);
//   const [walletBalance, setWalletBalance] = useState(0);
//   const [isEditing, setIsEditing] = useState(false);
//   const [isSaving, setIsSaving] = useState(false);
//   const [isLoading, setIsLoading] = useState(true);

//   // IMAGE STATES
//   const [avatarFile, setAvatarFile] = useState(null);
//   const [serverImageUrl, setServerImageUrl] = useState('');
//   const [localPreview, setLocalPreview] = useState(''); // abhi select ki hui file ka blob

//   const [passwordData, setPasswordData] = useState({
//     old_password: '',
//     new_password: '',
//     confirm_password: '',
//   });
//   const [isChangingPassword, setIsChangingPassword] = useState(false);
//   const [showPasswords, setShowPasswords] = useState({ old: false, new: false, confirm: false });

//   const getUserId = () => user?.id || user?._id || user?.user_id || '';

//   useEffect(() => {
//     fetchProfile();
//   }, []);

//   // blob URL leak na ho
//   useEffect(() => () => localPreview && URL.revokeObjectURL(localPreview), [localPreview]);

//   async function fetchProfile() {
//     try {
//       const userId = getUserId();
//       if (!userId) return;

//       const response = await getProfile(userId);
//       if (!isTrue(response?.result)) return;

//       const data = response.data || {};
//       const profile = {
//         fname: data.fname || '',
//         lname: data.lname || '',
//         email: data.email || '',
//         phone: data.mobile || '',
//         address: data.address || '',
//         referral_code: data.referral_code || '',
//       };

//       setFormData(profile);
//       setIsVerified(isTrue(data.verify_otp));
//       setWalletBalance(parseFloat(data.wallet) || 0);

//       const url = buildImageUrl(data.profile_image || data.image, response.path);
//       // ?v= cache-buster: upload ke baad nayi image turant dikhe
//       setServerImageUrl(url ? `${url}?v=${new Date(data.modify_at || 0).getTime()}` : '');

//       // Header `user.name` padhta hai, isliye stored user sync rakho
//       localStorage.setItem(
//         'user',
//         JSON.stringify({
//           ...user,
//           name: `${profile.fname} ${profile.lname}`.trim(),
//           email: profile.email,
//           phone: profile.phone,
//           address: profile.address,
//         }),
//       );
//     } catch (error) {
//       console.error('Error fetching profile:', error);
//     } finally {
//       setIsLoading(false);
//     }
//   }

//   const handleInputChange = (e) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({ ...prev, [name]: value }));
//   };

//   // Image select karne par sirf preview dikhao; upload "Update" dabane par hota hai
//   const handleImageChange = (e) => {
//     const file = e.target.files?.[0];
//     e.target.value = '';
//     if (!file) return;

//     if (!file.type.startsWith('image/')) {
//       return Swal.fire({ icon: 'warning', title: 'Invalid File', text: 'Please select an image file.' });
//     }
//     if (file.size > 5 * 1024 * 1024) {
//       return Swal.fire({ icon: 'warning', title: 'Image Too Large', text: 'Image size must be under 5 MB.' });
//     }

//     setAvatarFile(file);
//     setLocalPreview(URL.createObjectURL(file));
//   };

//   const handleSave = async (e) => {
//     if (e) e.preventDefault();
//     if (!isEditing || isSaving) return;

//     if (!formData.fname.trim() || !formData.email.trim() || !formData.phone.trim()) {
//       return Swal.fire({ icon: 'warning', title: 'Missing Fields', text: 'First name, email and phone are required.' });
//     }

//     setIsSaving(true);
//     try {
//       const payload = new FormData();
//       payload.append('userid', getUserId());
//       payload.append('fname', formData.fname.trim());
//       payload.append('lname', formData.lname.trim());
//       payload.append('email', formData.email.trim());
//       payload.append('mobile', formData.phone.trim());
//       payload.append('address', formData.address.trim());
//       if (avatarFile) payload.append('image', avatarFile);

//       const response = await user_update_profile(payload);

//       if (isTrue(response?.result)) {
//         Swal.fire({ icon: 'success', title: 'Profile Updated!', showConfirmButton: false, timer: 2000 });
//         setIsEditing(false);
//         setAvatarFile(null);
//         await fetchProfile(); // server se nayi image/naam
//         setLocalPreview('');
//       } else {
//         Swal.fire({ icon: 'error', title: 'Update Failed!', text: response?.msg || 'Please try again.' });
//       }
//     } catch (error) {
//       console.error('Update Error:', error);
//       Swal.fire({ icon: 'error', title: 'Update Failed!', text: 'Something went wrong.' });
//     } finally {
//       setIsSaving(false);
//     }
//   };

//   const handleCancelEdit = () => {
//     setIsEditing(false);
//     setAvatarFile(null);
//     setLocalPreview('');
//     fetchProfile();
//   };

//   const handleChangePassword = async (e) => {
//     e.preventDefault();
//     if (!passwordData.old_password || !passwordData.new_password || !passwordData.confirm_password) {
//       return Swal.fire({ icon: 'warning', title: 'Missing Fields', text: 'Please fill in all the password fields.' });
//     }
//     if (passwordData.new_password !== passwordData.confirm_password) {
//       return Swal.fire({ icon: 'error', title: 'Passwords Do Not Match', text: 'New password and confirm password must be the same.' });
//     }
    
//     setIsChangingPassword(true);
//     try {
//       const userId = getUserId();
//       const response = await change_password({
//         user_id: userId,
//         old_password: passwordData.old_password,
//         new_password: passwordData.new_password,
//         confirm_password: passwordData.confirm_password,
//       });
//       if (isTrue(response?.result)) {
//         Swal.fire({ icon: 'success', title: 'Password Changed!', showConfirmButton: false, timer: 2000 });
//         setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
//       } else {
//         Swal.fire({ icon: 'error', title: 'Change Failed!', text: response?.msg || 'Check your old password.' });
//       }
//     } catch {
//       Swal.fire({ icon: 'error', title: 'Error!', text: 'Something went wrong.' });
//     } finally {
//       setIsChangingPassword(false);
//     }
//   };

//   const togglePasswordVisibility = (field) => {
//     setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
//   };

//   const fullName = `${formData.fname} ${formData.lname}`.trim();
//   const initials = getInitials(formData.fname, formData.lname);
//   const strength = getStrength(passwordData.new_password);
//   const inputClass = `w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm font-medium text-gray-800 outline-none transition focus:ring-4 focus:ring-orange-400/10 disabled:bg-gray-50/80 disabled:text-gray-500 disabled:cursor-not-allowed`;

//   if (isLoading) {
//     return (
//       <div className="min-h-screen bg-[#F7F7FD] flex flex-col">
//         <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
//            <div className="h-[200px] w-full rounded-3xl pf-shimmer mb-8" />
//            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//              <div className="h-[500px] rounded-3xl pf-shimmer col-span-2" />
//              <div className="h-[500px] rounded-3xl pf-shimmer" />
//            </div>
//         </main>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-[#F7F7FD] flex flex-col font-sans">
//       <style>{pageStyles}</style>

//       <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        
//         {/* TOP BANNER */}
//         <div className="pf-fade-up relative mb-8 flex flex-col items-center gap-6 overflow-hidden rounded-[2rem] bg-gradient-to-r from-orange-50 to-orange-100 p-6 sm:flex-row sm:p-8">
//           <div className="relative z-10 h-32 w-32 flex-shrink-0 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg sm:h-40 sm:w-40">
//             <Avatar imageUrl={localPreview || serverImageUrl} initials={initials} />
            
//             <input 
//               type="file" 
//               ref={fileInputRef} 
//               onChange={handleImageChange} 
//               accept="image/*" 
//               className="hidden" 
//             />
            
//             {isEditing && (
//               <button 
//                 type="button"
//                 onClick={() => fileInputRef.current?.click()}
//                 className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white shadow-md hover:bg-orange-600 transition-transform hover:scale-105"
//               >
//                  <Camera className="h-4 w-4" />
//               </button>
//             )}
//           </div>

//           <div className="relative z-10 flex-1 text-center sm:text-left">
//             <div className="flex items-center justify-center gap-2 sm:justify-start">
//               {fullName && <h1 className="text-3xl font-extrabold" style={{ color: NAVY }}>{fullName}</h1>}
//               {isVerified && (
//                 <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-white" title="Verified">
//                   <Check className="h-3 w-3" />
//                 </span>
//               )}
//             </div>
            
//             <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-gray-700 sm:justify-start">
//               {formData.email && <span className="flex items-center gap-1.5"><Mail className="h-4 w-4 text-gray-500" /> {formData.email}</span>}
//               {formData.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4 text-gray-500" /> {formData.phone}</span>}
//               {formData.address && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-gray-500" /> {formData.address}</span>}
//             </div>
//           </div>
//         </div>

//         {/* MAIN GRID */}
//         <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 xl:gap-8">
          
//           {/* LEFT COLUMN (Form) */}
//           <div className="lg:col-span-2 flex flex-col gap-6">
//             <div className="pf-fade-up rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              
//               <div className="mb-8 flex flex-col items-start justify-between gap-4 border-b border-gray-100 pb-5 sm:flex-row sm:items-center">
//                 <div className="flex items-center gap-3">
//                   <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-500">
//                     <User className="h-5 w-5" />
//                   </div>
//                   <div>
//                     <h2 className="text-xl font-bold" style={{ color: NAVY }}>Personal Information</h2>
//                     <p className="text-xs text-gray-500">Update your personal information</p>
//                   </div>
//                 </div>
                
//                 {!isEditing ? (
//                   <button
//                     onClick={() => setIsEditing(true)}
//                     className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-5 py-2.5 text-sm font-bold text-orange-600 transition-all hover:bg-orange-100 active:scale-95"
//                   >
//                     <Pencil className="h-4 w-4" /> Edit Info
//                   </button>
//                 ) : (
//                   <div className="flex items-center gap-2">
//                     <button
//                       onClick={handleCancelEdit}
//                       className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-600 transition-all hover:bg-gray-50 active:scale-95"
//                     >
//                       <X className="h-4 w-4" /> Cancel
//                     </button>
//                     <button
//                       onClick={handleSave}
//                       disabled={isSaving}
//                       className="flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-orange-600 active:scale-95 disabled:opacity-50"
//                     >
//                       <Save className="h-4 w-4" /> {isSaving ? 'Saving...' : 'Update'}
//                     </button>
//                   </div>
//                 )}
//               </div>

//               <form onSubmit={handleSave} className="flex flex-col gap-6">
//                 <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
//                   <div>
//                     <FieldLabel required>First Name</FieldLabel>
//                     <div className="relative">
//                       <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input type="text" name="fname" value={formData.fname} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
//                     </div>
//                   </div>

//                   <div>
//                     <FieldLabel>Last Name</FieldLabel>
//                     <div className="relative">
//                       <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input type="text" name="lname" value={formData.lname} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
//                     </div>
//                   </div>

//                   <div>
//                     <FieldLabel required>Email Address</FieldLabel>
//                     <div className="relative">
//                       <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input type="email" name="email" value={formData.email} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
//                     </div>
//                   </div>

//                   <div>
//                     <FieldLabel required>Phone Number</FieldLabel>
//                     <div className="relative">
//                       <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} disabled={!isEditing} className={inputClass} />
//                     </div>
//                   </div>

//                   <div>
//                     <FieldLabel>Referral Code</FieldLabel>
//                     <div className="relative">
//                       <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input 
//                         type="text" 
//                         name="referral_code" 
//                         value={formData.referral_code} 
//                         readOnly 
//                         className={`${inputClass} bg-gray-100 cursor-pointer`}
//                         onClick={(e) => {
//                           if (!formData.referral_code) return;
//                           e.target.select();
//                           navigator.clipboard.writeText(formData.referral_code);
//                           Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Copied!', showConfirmButton: false, timer: 1500 });
//                         }}
//                       />
//                     </div>
//                   </div>
//                 </div>

//                 <div>
//                    <FieldLabel>Service Address</FieldLabel>
//                    <textarea name="address" value={formData.address} onChange={handleInputChange} disabled={!isEditing} rows={3} className={`${inputClass} resize-none`} />
//                 </div>
//               </form>
//             </div>
//           </div>

//           {/* RIGHT COLUMN */}
//           <div className="flex flex-col gap-6">
//             <div className="pf-fade-up rounded-3xl bg-gradient-to-br from-orange-50 to-orange-100 p-6 shadow-sm border border-orange-100">
//               <div className="flex items-center justify-between">
//                 <div className="flex items-center gap-2">
//                   <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-md">
//                     <Wallet className="h-5 w-5" />
//                   </div>
//                   <h3 className="text-lg font-bold" style={{ color: NAVY }}>Wallet Balance</h3>
//                 </div>              
//               </div>

//               <div className="mt-4">
//                 <h2 className="text-3xl font-extrabold flex items-baseline gap-1" style={{ color: NAVY }}>
//                   <span className="text-xl text-orange-500">$</span> {formatUSD(walletBalance)}
//                 </h2>
//                 <p className="text-xs font-medium text-gray-600 mt-1">Use your wallet for bookings & services</p>
//               </div>
//             </div>

//             <div className="pf-fade-up rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
//               <div className="mb-5 flex items-center gap-3">
//                 <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
//                   <Lock className="h-5 w-5" />
//                 </div>
//                 <div>
//                   <h3 className="text-lg font-bold" style={{ color: NAVY }}>Change Password</h3>
//                   <p className="text-xs text-gray-500">Keep your account secure</p>
//                 </div>
//               </div>

//               <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
//                 {[
//                   { key: 'old', field: 'old_password', placeholder: 'Current Password' },
//                   { key: 'new', field: 'new_password', placeholder: 'New Password' },
//                   { key: 'confirm', field: 'confirm_password', placeholder: 'Confirm New Password' },
//                 ].map((f) => (
//                   <div key={f.key}>
//                     <div className="relative">
//                       <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
//                       <input
//                         type={showPasswords[f.key] ? 'text' : 'password'}
//                         name={f.field}
//                         value={passwordData[f.field]}
//                         onChange={(e) => setPasswordData((prev) => ({ ...prev, [f.field]: e.target.value }))}
//                         placeholder={f.placeholder}
//                         className="w-full rounded-xl border border-gray-200 bg-gray-50/50 py-3 pl-10 pr-10 text-sm font-medium text-gray-800 outline-none transition focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-400/10"
//                       />
//                       <button type="button" onClick={() => togglePasswordVisibility(f.key)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
//                         {showPasswords[f.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
//                       </button>
//                     </div>
//                     {f.key === 'new' && passwordData.new_password && (
//                       <div className="mt-1.5 flex gap-1">
//                          {[1,2,3,4].map(n => <span key={n} className={`h-1 flex-1 rounded-full ${strength.score >= n ? STRENGTH_COLORS[strength.score] : 'bg-gray-200'}`} />)}
//                       </div>
//                     )}
//                   </div>
//                 ))}
//                 <button type="submit" disabled={isChangingPassword} className="mt-2 w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-md transition hover:bg-orange-600 active:scale-95 disabled:opacity-50">
//                   {isChangingPassword ? 'Updating...' : 'Update Password'}
//                 </button>
//               </form>
//             </div>
//           </div>
//         </div>
//       </main>
//     </div>
//   );
// };

// export default ProfilePage;