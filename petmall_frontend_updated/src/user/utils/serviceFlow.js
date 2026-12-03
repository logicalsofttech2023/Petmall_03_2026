  import { toSlug } from './slug';

  /*
  FLOW
  1. Home MainCategory       -> /services/:cat                   (SubCategoryMain)
  2. SubCategoryMain         -> /services/:cat/:sub              (SubCategoryListing)
  3. SubCategoryListing      -> /services/:cat/by/:vendorSlug    (SubCategoryMainByVendor)
  4. SubCategoryMainByVendor -> /:cat/:vendorId                  (ProviderServicesPage)
  */

  // "SubCategoryMain ko kisne bheja" = uska mode
  export const FROM = {
    HOME: 'home',        // category pick mode
    LISTING: 'listing',  // vendor pick mode
  };
  export const VENDOR_KEY = 'selectedVendor';
  const catPath = (cat) => `/services/${toSlug(cat.name) || cat.id}`;

  // Step 1: Home -> SubCategoryMain
  export const goToCategory = (navigate, cat, image = '') =>
    navigate(catPath(cat), {
      state: {
        from: FROM.HOME,
        categoryId: String(cat.id),
        category: { id: String(cat.id), name: cat.name },
        subCategory: cat.name,
        image,
      },
    });

  // Step 2: SubCategoryMain -> SubCategoryListing
  export const goToListing = (navigate, cat, sub) =>
    navigate(`${catPath(cat)}/${toSlug(sub.name) || sub.id}`, {
      state: { category: cat, subcategory: sub },
    });

  // Step 3: SubCategoryListing -> SubCategoryMainByVendor
  export const goToVendorServices = (navigate, cat, vendor) => {
    const state = {
      from: FROM.LISTING,
      id: vendor.id,
      category: { id: String(cat.id), name: cat.name },
      name: vendor.name,
      rating: vendor.rating,
      totalReviews: vendor.totalReviews,
      categoryId: String(vendor.categoryId ?? cat.id),
      subCategory: vendor.subCategory ?? cat.name,
      image: vendor.image,
      experience: vendor.experience,
      location: vendor.location,
      starting_price: vendor.starting_price,
    };

    localStorage.setItem(VENDOR_KEY, JSON.stringify(state));
    navigate(`${catPath(cat)}/by/${toSlug(vendor.name) || 'provider'}`, { state });
  }; 

  // Step 4: SubCategoryMainByVendor -> Provider page
  // URL: /:categorySlug/:vendorId  (e.g. /cleaning/45)
  export const goToProvider = (navigate, provider, sub) =>
    navigate(`/${toSlug(provider.categoryName) || 'provider'}/${provider.id}`, {
      state: {
        id: provider.id,
        categoryId: provider.categoryId,
        categoryName: provider.subCategory,
        image: provider.image,
        selectedSubId: String(sub.id),
        selectedSubName: sub.name,
      },
    });