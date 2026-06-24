// API Configuration for both Vercel and localhost environments
export const API_CONFIG = {
  // For Vercel deployment - use relative paths
  VERCEL_API_URL: '/api',
  
  // For localhost development
  LOCAL_API_URL: 'http://localhost:6202/api',
  
  // Detect environment
  isVercel: () => {
    return window.location.hostname.includes('vercel.app') || 
           window.location.hostname.includes('parking.vjstartup.com');
  },
  
  // Get the correct API URL
  getApiUrl: () => {
    return API_CONFIG.isVercel() ? API_CONFIG.VERCEL_API_URL : API_CONFIG.LOCAL_API_URL;
  }
};

export default API_CONFIG;
