<<<<<<< HEAD
import Link from 'next/link';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#0a1f33] text-white">
      <div className="container mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#176B4A] to-[#0f4f35] flex items-center justify-center">
                <span className="text-white font-black text-sm">HR</span>
              </div>
              <div className="leading-none">
                <span className="font-black text-white text-xl tracking-tight">HR FARMS</span>
                <span className="block text-[#C5A45A] text-[9px] font-semibold tracking-widest uppercase">HR INDUSTIES</span>
              </div>
            </div>
            <p className="text-white/60 text-sm leading-relaxed max-w-sm">
              Modern digital farm management for Indian dairy operations. Manage cattle, milk records, 
              health data, feed stock, and worker attendance — all in one platform.
            </p>
            <div className="flex items-center gap-3 mt-6">
              <span className="inline-flex items-center gap-1.5 bg-[#176B4A]/20 border border-[#176B4A]/30 text-green-400 text-xs font-medium px-3 py-1.5 rounded-full">
                <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                System Online
              </span>
              <span className="text-white/40 text-xs">99.9% uptime</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white/90 uppercase tracking-wider mb-4">Company</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Home', href: '/' },
                { label: 'About Us', href: '/about' },
                { label: 'Our Farm', href: '/farm' },
                { label: 'Operations', href: '/operations' },
                { label: 'Contact', href: '/contact' },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/50 hover:text-white text-sm transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* ERP */}
          <div>
            <h4 className="text-sm font-semibold text-white/90 uppercase tracking-wider mb-4">ERP Platform</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Login to ERP', href: '/auth/login' },
                { label: 'Dairy Module', href: '/auth/login' },
                { label: 'Poultry Module', href: '/auth/login' },
                { label: 'Paper Industry', href: '/auth/login' },
                { label: 'Finance', href: '/auth/login' },
              ].map((link, i) => (
                <li key={i}>
                  <Link href={link.href} className="text-white/50 hover:text-white text-sm transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-white/40 text-sm">
            &copy; {year} HR INDUSTIES. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-white/40 text-xs">
            <span>Built in India 🇮🇳</span>
            <span>·</span>
            <span>IST Timezone</span>
            <span>·</span>
            <span>₹ INR Currency</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
=======
import Link from 'next/link';

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-[#0a1f33] text-white">
      <div className="container mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#176B4A] to-[#0f4f35] flex items-center justify-center">
                <span className="text-white font-black text-sm">HR</span>
              </div>
              <div className="leading-none">
                <span className="font-black text-white text-xl tracking-tight">HR FARMS</span>
                <span className="block text-[#C5A45A] text-[9px] font-semibold tracking-widest uppercase">HR INDUSTIES</span>
              </div>
            </div>
            <p className="text-white/60 text-sm leading-relaxed max-w-sm">Modern digital farm management for Indian dairy operations. Manage cattle, milk records, health data, feed stock, and worker attendance.</p>
            <div className="flex items-center gap-3 mt-6">
              <span className="inline-flex items-center gap-1.5 bg-[#176B4A]/20 border border-[#176B4A]/30 text-green-400 text-xs font-medium px-3 py-1.5 rounded-full">
                <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />System Online
              </span>
              <span className="text-white/40 text-xs">99.9% uptime</span>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white/90 uppercase tracking-wider mb-4">Company</h4>
            <ul className="space-y-2.5">
              {[{ label:'Home',href:'/' },{ label:'About Us',href:'/about' },{ label:'Our Farm',href:'/farm' },{ label:'Operations',href:'/operations' },{ label:'Contact',href:'/contact' }].map((link) => (
                <li key={link.href}><Link href={link.href} className="text-white/50 hover:text-white text-sm transition-colors">{link.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white/90 uppercase tracking-wider mb-4">ERP Platform</h4>
            <ul className="space-y-2.5">
              {['Login to ERP','Dairy Module','Poultry Module','Paper Industry','Finance'].map((label) => (
                <li key={label}><Link href="/auth/login" className="text-white/50 hover:text-white text-sm transition-colors">{label}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-white/40 text-sm">&copy; {year} HR INDUSTIES. All rights reserved.</p>
          <div className="flex items-center gap-4 text-white/40 text-xs"><span>Built in India 🇮🇳</span><span>·</span><span>IST Timezone</span><span>·</span><span>₹ INR Currency</span></div>
        </div>
      </div>
    </footer>
  );
}
>>>>>>> origin/feature/public-website
