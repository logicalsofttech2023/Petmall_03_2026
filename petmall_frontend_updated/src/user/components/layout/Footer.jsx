import { useState } from 'react';
import { Link } from 'react-router-dom';
import logo from '@/assets/images/bHyyve.png';
import { FaUser, FaEnvelope, FaPhoneAlt } from "react-icons/fa";
import {
  get_faq,
  about_company,
  contact_us,
  add_contact_us,
  getStored
} from '@/user/api/userApi';

const Footer = () => {

  const [activeModal, setActiveModal] = useState(null);
  const [loading, setLoading] = useState(false);

  const [faqs, setFaqs] = useState([]);
  const [aboutData, setAboutData] = useState(null);
  const [contactData, setContactData] = useState(null);
  const [legalData, setLegalData] = useState({ privacy: null, terms: null });
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const [contactForm, setContactForm] = useState({
    title: '',
    description: '',
  });
  const [formStatus, setFormStatus] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const userData = getStored("userData", null) || getStored("user", null);
  const userId = userData?.id || userData?.userid || userData?.user_id || "";

  const fetchFaqs = async () => {
    setLoading(true);
    try {
      const res = await get_faq();

      if (res?.data && Array.isArray(res.data)) {
        setFaqs(res.data);
      } else if (Array.isArray(res)) {
        setFaqs(res);
      } else {
        setFaqs([]);
      }
    } catch (err) {
      console.error('FAQ fetch error:', err);
      setFaqs([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchAbout = async () => {
    setLoading(true);
    try {
      const res = await about_company();

      const aboutUs = res?.about_us || res?.data?.about_us || res?.data || null;
      const privacy = res?.privacy_policy || res?.data?.privacy_policy || null;
      const terms = res?.terms_conditions || res?.data?.terms_conditions || null;

      setAboutData(aboutUs);
      setLegalData({ privacy, terms });
    } catch (err) {
      console.error('About fetch error:', err);
      setAboutData(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchContact = async () => {
    setLoading(true);
    try {
      const res = await contact_us();

      if (res?.data) {
        setContactData(res.data);
      } else {
        setContactData(res);
      }
    } catch (err) {
      console.error('Contact fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (type) => {
    setActiveModal(type);
    if (type === 'faq' && faqs.length === 0) fetchFaqs();
    if ((type === 'about' || type === 'privacy' || type === 'terms') && !aboutData) fetchAbout();
    if (type === 'contact' && !contactData) fetchContact();
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormStatus({ type: '', message: '' });

    if (!userId) {
      setFormStatus({
        type: 'error',
        message: 'Please login first to send a message.'
      });
      setSubmitting(false);
      return;
    }

    try {
      const res = await add_contact_us({
        user_id: userId,
        title: contactForm.title,
        description: contactForm.description,
      });

      const isSuccess = res?.result === "true" || res?.result === true;

      if (isSuccess) {
        setFormStatus({
          type: 'success',
          message: res?.msg || 'Thank you! We will get back to you soon.'
        });
        setContactForm({ title: '', description: '' });
        setTimeout(() => {
          setActiveModal(null);
          setFormStatus({ type: '', message: '' });
        }, 2500);
      } else {
        setFormStatus({
          type: 'error',
          message: res?.msg || 'Something went wrong. Please try again.'
        });
      }
    } catch {
      setFormStatus({
        type: 'error',
        message: 'Network error. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const stripHtml = (html) => {
    if (!html) return '';
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&mdash;/g, '—')
      .replace(/&ldquo;/g, '"')
      .replace(/&rdquo;/g, '"')
      .replace(/&rsquo;/g, "'")
      .replace(/&#39;/g, "'")
      .replace(/\r\n/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  return (
    <>
      <footer className="bg-gray-900 text-gray-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">

            <div>
              <div className="flex items-center gap-2 mb-4">
                <Link to="/" className="flex items-center gap-2">
                  <img src={logo} alt="bHyyve Logo" className="w-8 h-8 rounded-lg object-cover" />
                  <span className="text-xl font-bold text-white hidden sm:inline">Petmall</span>
                </Link>
              </div>
              <p className="text-sm">Your trusted platform for quality services</p>
            </div>

            <div>
              <h3 className="text-white font-semibold mb-4">For Customers</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <button
                    onClick={() => openModal('contact')}
                    className="hover:text-yellow-400 transition-colors text-left"
                  >
                    Contact Us
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => openModal('faq')}
                    className="hover:text-yellow-400 transition-colors text-left"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => openModal('about')}
                    className="hover:text-yellow-400 transition-colors text-left"
                  >
                    About Company
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-white font-semibold mb-4">For Professionals</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="hover:text-yellow-400 transition-colors">
                    Register as a professional
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-white font-semibold mb-4">Social Links</h3>
              <div className="flex gap-4">
                <a href="#" className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center hover:bg-yellow-600 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2s9 5 20 5a9.5 9.5 0 00-9-5.5c4.75 2.25 7-7 7-7" />
                  </svg>
                </a>
                <a href="#" className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center hover:bg-yellow-600 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18 2h-3a6 6 0 00-6 6v3H7v4h2v8h4v-8h3l1-4h-4V8a2 2 0 012-2h3z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center text-sm">
            <p>&copy; 2026 petmall. All rights reserved.</p>
            <div className="flex gap-4 mt-4 md:mt-0">
              <button
                onClick={() => openModal('privacy')}
                className="hover:text-yellow-400 transition-colors"
              >
                Privacy Policy
              </button>
              <button
                onClick={() => openModal('terms')}
                className="hover:text-yellow-400 transition-colors"
              >
                Terms of Service
              </button>
              <a href="#" className="hover:text-yellow-400 transition-colors">
                Cookie Policy
              </a>
            </div>
          </div>
        </div>
      </footer>

      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-yellow-600 to-yellow-500">
              <h2 className="text-lg font-bold text-white">
                {activeModal === 'faq' && '❓ Frequently Asked Questions'}
                {activeModal === 'about' && '🏢 About Company'}
                {activeModal === 'contact' && '📞 Contact Us'}
                {activeModal === 'privacy' && '🔒 Privacy Policy'}
                {activeModal === 'terms' && '📜 Terms & Conditions'}
              </h2>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <>

                  {activeModal === 'faq' && (
                    <div className="space-y-3">
                      {faqs.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">No FAQs available.</p>
                      ) : (
                        faqs.map((faq, idx) => (
                          <div key={faq.id || idx} className="border border-gray-200 rounded-xl overflow-hidden">
                            <button
                              onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                              className="w-full flex items-center justify-between px-4 py-3 text-left bg-gray-50 hover:bg-gray-100 transition-colors"
                            >
                              <span className="font-medium text-gray-800 pr-4">
                                {stripHtml(faq.question)}
                              </span>
                              <svg
                                className={`w-5 h-5 text-yellow-600 transition-transform flex-shrink-0 ${
                                  openFaqIndex === idx ? 'rotate-180' : ''
                                }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                            {openFaqIndex === idx && (
                              <div className="px-4 py-3 text-sm text-gray-600 bg-white border-t border-gray-100 leading-relaxed">
                                {stripHtml(faq.answer)}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeModal === 'about' && (
                    <div className="space-y-4">
                      {aboutData ? (
                        <>
                          <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                            <div className="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
                              <span className="text-2xl">🏢</span>
                            </div>
                            <div>
                              <h3 className="text-xl font-bold text-gray-800">
                                {stripHtml(aboutData.title || aboutData.name || 'About Us')}
                              </h3>
                            </div>
                          </div>
                          <div className="text-gray-700 leading-relaxed text-sm whitespace-pre-line">
                            {stripHtml(aboutData.content || aboutData.description || aboutData.about || '')}
                          </div>
                        </>
                      ) : (
                        <p className="text-center text-gray-500 py-8">No information available.</p>
                      )}
                    </div>
                  )}

                  {activeModal === 'contact' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                      <div className="space-y-4">
                        <h3 className="font-semibold text-gray-800 mb-2">Get in Touch</h3>
                        {contactData ? (
                          <>
                            {contactData.name && (
                              <div className="flex items-start gap-3">
                                <FaUser className="text-yellow-600 text-lg mt-1" />
                                <div>
                                  <p className="text-xs text-gray-500">Name</p>
                                  <p className="text-sm text-gray-800 font-medium">{contactData.name}</p>
                                </div>
                              </div>
                            )}
                            {contactData.email && (
                              <div className="flex items-start gap-3">
                                <FaEnvelope className="text-yellow-600 text-lg mt-1" />
                                <div>
                                  <p className="text-xs text-gray-500">Email</p>
                                  <a href={`mailto:${contactData.email}`} className="text-sm text-gray-800 hover:text-yellow-600">
                                    {contactData.email}
                                  </a>
                                </div>
                              </div>
                            )}
                            {contactData.phone && (
                              <div className="flex items-start gap-3">
                                <FaPhoneAlt className="text-yellow-600 text-base mt-1" />
                                <div>
                                  <p className="text-xs text-gray-500">Phone</p>
                                  <a href={`tel:${contactData.phone}`} className="text-sm text-gray-800 hover:text-yellow-600">
                                    {contactData.phone}
                                  </a>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-gray-500">Contact details loading...</p>
                        )}
                      </div>

                      <form onSubmit={handleContactSubmit} className="space-y-3">
                        <input
                          type="text"
                          placeholder="Subject / Title *"
                          required
                          value={contactForm.title}
                          onChange={(e) => setContactForm({ ...contactForm, title: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent outline-none"
                        />
                        <textarea
                          placeholder="Describe your issue *"
                          required
                          rows={5}
                          value={contactForm.description}
                          onChange={(e) => setContactForm({ ...contactForm, description: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent outline-none resize-none"
                        />

                        {formStatus.message && (
                          <div className={`text-xs px-3 py-2 rounded-lg ${
                            formStatus.type === 'success'
                              ? 'bg-green-50 text-green-700 border border-green-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}>
                            {formStatus.message}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full bg-yellow-600 hover:bg-yellow-700 disabled:bg-yellow-400 text-white font-medium py-2 rounded-lg transition-colors text-sm"
                        >
                          {submitting ? 'Sending...' : 'Send Message'}
                        </button>

                        {!userId && (
                          <p className="text-xs text-amber-600 text-center">
                            ⚠️ Please login to send a message
                          </p>
                        )}
                      </form>
                    </div>
                  )}

                  {activeModal === 'privacy' && (
                    <div className="space-y-4">
                      {legalData.privacy ? (
                        <>
                          <h3 className="text-xl font-bold text-gray-800">
                            {stripHtml(legalData.privacy.title)}
                          </h3>
                          {/* <div className="text-gray-700 leading-relaxed text-sm whitespace-pre-line">
                            {stripHtml(legalData.privacy.content)}
                          </div> */}

                          <div
  className="text-gray-700 leading-relaxed text-sm [&_h2]:font-bold [&_h2]:text-base [&_h2]:mt-4 [&_ul]:list-disc [&_ul]:pl-5"
  dangerouslySetInnerHTML={{ __html: legalData.privacy.content }}
/>
                        </>
                      ) : (
                        <p className="text-center text-gray-500 py-8">No privacy policy available.</p>
                      )}
                    </div>
                  )}

                  {activeModal === 'terms' && (
                    <div className="space-y-4">
                      {legalData.terms ? (
                        <>
                          <h3 className="text-xl font-bold text-gray-800">
                            {stripHtml(legalData.terms.title)}
                          </h3>
                          <div className="text-gray-700 leading-relaxed text-sm whitespace-pre-line">
                            {stripHtml(legalData.terms.content)}
                          </div>
                        </>
                      ) : (
                        <p className="text-center text-gray-500 py-8">No terms available.</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Footer;