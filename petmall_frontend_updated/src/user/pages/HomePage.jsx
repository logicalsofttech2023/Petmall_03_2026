import { useEffect } from 'react';
import AIHomeBanner from '@/user/components/home/AIHomeBanner';
import MainCategory from '@/user/components/home/MainCategory';
import ViewLatestOffer from '@/user/components/home/ViewLatestOffer';
import WhyChooseUs from '@/user/components/home/WhyChooseUs';
import { home_signup_last_date, getStored } from '@/user/api/userApi';
import { useSearchData } from '@/user/context/SearchDataContext';
import useUserLocation from '@/shared/hooks/useUserLocation';

function HomePage() {
  const user = getStored('user');
  const userId = String(user?.id || user?._id || user?.user_id || '');

  const { load: loadSearchData } = useSearchData();
  const { lat, lng } = useUserLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Home load par (aur location badalne par) 4 search APIs ek saath call -> Header search me use hota hai
  useEffect(() => {
    if (!userId || !lat || !lng) return;
    loadSearchData();
  }, [userId, lat, lng, loadSearchData]);

  useEffect(() => {
    if (!userId) return;
    home_signup_last_date({ user_id: userId });
  }, [userId]);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FAFAFF] flex flex-col">
      <main className="flex-1 w-full">
<div className="w-full px-2 sm:px-3 md:px-4 lg:px-5 xl:px-6 pb-8 sm:pb-10 space-y-6 sm:space-y-8">
          <AIHomeBanner />
          <MainCategory />
          <ViewLatestOffer />
          <WhyChooseUs />
        </div>
      </main>
    </div>
  );
}

export default HomePage;