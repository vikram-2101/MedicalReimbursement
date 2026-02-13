import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, FileText, Search, Shield, Menu, X, Phone, Mail, Globe, LogOut, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, logout, user } = useAuth();

  const isActivePath = (path: string) => location.pathname === path;

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const handleLogout = () => {
      logout();
      navigate('/login');
      setIsMobileMenuOpen(false);
  };

  return (
    <>
      {/* Skip to content link for accessibility */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      
      <header className="bg-white shadow-gov-md" role="banner">
        <div className="max-w-7xl mx-auto">
          {/* Government top bar */}
          <div className="hidden md:block border-b border-gov-neutral-200 bg-gov-neutral-50">
            <div className="px-4 sm:px-6 lg:px-8">
              <div className="flex justify-between items-center py-2 text-sm">
                <nav className="flex space-x-6" aria-label="Quick Links">
                  <a href="https://www.jnu.ac.in" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors" 
                     target="_blank" rel="noopener noreferrer">
                    JNU Main Site
                  </a>
                  <a href="#" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors">RTI</a>
                  <a href="#" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors">Directory</a>
                  <a href="#" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors">Contact Us</a>
                  <a href="#" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors">Emergency Services</a>
                  <a href="#" className="text-gov-neutral-600 hover:text-gov-primary-600 transition-colors">Holidays</a>
                </nav>
                <div className="flex items-center space-x-6">
                  <div className="flex items-center space-x-4 text-gov-neutral-600">
                    <div className="flex items-center space-x-1">
                      <Phone className="w-4 h-4" />
                      <span>011-26704077</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Mail className="w-4 h-4" />
                      <span>medical@jnu.ac.in</span>
                    </div>
                  </div>
                  <button 
                    className="flex items-center space-x-1 text-gov-primary-600 hover:text-gov-primary-700 font-medium transition-colors"
                    aria-label="Switch to Hindi"
                  >
                    <Globe className="w-4 h-4" />
                    <span className="font-hindi">हिंदी</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Main header */}
          <div className="px-4 sm:px-6 lg:px-8 py-4 lg:py-6">
            <div className="flex items-center justify-between">
              {/* Logo and title section */}
              <div className="flex items-center space-x-4 lg:space-x-6">
                <div className="flex-shrink-0">
                  <Link to="/">
                    <div className="w-16 h-16 lg:w-20 lg:h-20 bg-gradient-to-br from-gov-primary-600 to-gov-primary-800 rounded-full flex items-center justify-center shadow-gov-md">
                        <GraduationCap className="w-10 h-10 lg:w-12 lg:h-12 text-white" aria-hidden="true" />
                    </div>
                  </Link>
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-responsive-h2 text-gov-primary-800 font-bold font-hindi leading-tight">
                    जवाहरलाल नेहरू विश्वविद्यालय
                  </h1>
                  <p className="text-lg lg:text-xl text-gov-primary-700 font-semibold mt-1">
                    Jawaharlal Nehru University
                  </p>
                  <p className="text-sm lg:text-base text-gov-neutral-600 mt-1 font-medium">
                    Medical Reimbursement Portal
                  </p>
                </div>
              </div>

              {/* Desktop Navigation */}
              <nav className="hidden lg:flex space-x-2" aria-label="Main Navigation">
                {isAuthenticated ? (
                    <>
                        {user?.role === 'employee' && (
                            <>
                                <Link 
                                  to="/" 
                                  className={`nav-gov-link flex items-center space-x-2 px-4 py-2 ${
                                    isActivePath('/') ? 'nav-gov-link-active' : ''
                                  }`}
                                  aria-current={isActivePath('/') ? 'page' : undefined}
                                >
                                  <FileText className="w-5 h-5" aria-hidden="true" />
                                  <span>Submit Claim</span>
                                </Link>
                                <Link 
                                  to="/status" 
                                  className={`nav-gov-link flex items-center space-x-2 px-4 py-2 ${
                                    isActivePath('/status') ? 'nav-gov-link-active' : ''
                                  }`}
                                  aria-current={isActivePath('/status') ? 'page' : undefined}
                                >
                                  <Search className="w-5 h-5" aria-hidden="true" />
                                  <span>Track Status</span>
                                </Link>
                            </>
                        )}
                        
                        <div className="flex items-center ml-4 pl-4 border-l border-gray-300 space-x-4">
                            <div className="flex flex-col items-end">
                                <span className="text-sm font-medium text-gray-900">{user?.name}</span>
                                <span className="text-xs text-gray-500 capitalize">{user?.role?.replace('_', ' ')}</span>
                            </div>
                            <button
                                onClick={handleLogout}
                                className="flex items-center space-x-2 px-4 py-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-md transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                                <span>Logout</span>
                            </button>
                        </div>
                    </>
                ) : (
                  <>
                    <Link 
                      to="/admin/login" 
                      className={`nav-gov-link  flex items-center space-x-2 px-4 py-2 ${
                        isActivePath('/admin/login') ? 'nav-gov-link-active' : ''
                      } inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500`}
                      aria-current={isActivePath('/admin/login') ? 'page' : undefined}
                    >
                      <Shield className="w-5 h-5" aria-hidden="true" />
                      <span>Admin Login</span>
                    </Link>
                  
                  </>
                )}
              </nav>

              {/* Mobile menu button */}
              <button
                className="lg:hidden p-2 rounded-gov text-gov-neutral-600 hover:text-gov-primary-600 hover:bg-gov-neutral-100 transition-colors"
                onClick={toggleMobileMenu}
                aria-expanded={isMobileMenuOpen}
                aria-label="Toggle navigation menu"
              >
                {isMobileMenuOpen ? (
                  <X className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <Menu className="w-6 h-6" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Navigation */}
          {isMobileMenuOpen && (
            <div className="lg:hidden border-t border-gov-neutral-200 bg-gov-neutral-50" role="navigation" aria-label="Mobile Navigation">
              <div className="px-4 py-4 space-y-2">
                {isAuthenticated ? (
                    <>
                        <div className="px-3 py-2 border-b border-gray-200 mb-2">
                            <p className="font-medium text-gray-900">{user?.name}</p>
                            <p className="text-sm text-gray-500 capitalize">{user?.role?.replace('_', ' ')}</p>
                        </div>
                        {user?.role === 'employee' && (
                            <>
                                <Link 
                                  to="/" 
                                  className={`nav-gov-link flex items-center space-x-3 px-3 py-3 w-full text-left rounded-gov ${
                                    isActivePath('/') ? 'nav-gov-link-active' : ''
                                  }`}
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  <FileText className="w-5 h-5" aria-hidden="true" />
                                  <span className="font-medium">Submit Medical Claim</span>
                                </Link>
                                <Link 
                                  to="/status" 
                                  className={`nav-gov-link flex items-center space-x-3 px-3 py-3 w-full text-left rounded-gov ${
                                    isActivePath('/status') ? 'nav-gov-link-active' : ''
                                  }`}
                                  onClick={() => setIsMobileMenuOpen(false)}
                                >
                                  <Search className="w-5 h-5" aria-hidden="true" />
                                  <span className="font-medium">Track Application Status</span>
                                </Link>
                            </>
                        )}
                        <button
                            onClick={handleLogout}
                            className="nav-gov-link flex items-center space-x-3 px-3 py-3 w-full text-left rounded-gov text-red-600 hover:bg-red-50"
                        >
                            <LogOut className="w-5 h-5" />
                            <span className="font-medium">Logout</span>
                        </button>
                    </>
                ) : (
                   <Link 
                      to="/admin/login" 
                      className={`nav-gov-link  flex items-center space-x-2 px-4 py-2 ${
                        isActivePath('/admin/login') ? 'nav-gov-link-active' : ''
                      } inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500`}
                      aria-current={isActivePath('/admin/login') ? 'page' : undefined}
                    >
                      <Shield className="w-5 h-5" aria-hidden="true" />
                      <span>Admin Login</span>
                    </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </header>
    </>
  );
};

export default Header;