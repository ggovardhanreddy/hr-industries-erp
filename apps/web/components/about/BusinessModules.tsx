import Link from 'next/link';
import { Milk, Bird, Factory, LayoutDashboard } from 'lucide-react';

const DIVISIONS = [
  { href: '/dairy', title: 'Dairy – HR Farms', desc: 'Cows, calves, milk, health, feed, breeding', icon: Milk },
  { href: '/poultry', title: 'Poultry', desc: 'Batches, eggs, feed and mortality', icon: Bird },
  { href: '/paper', title: 'Paper Industry', desc: 'Machines, production and maintenance', icon: Factory },
];

const MODULES = [
  ['Medicines', '/medicines'], ['Feed', '/feed'], ['Cleaning', '/cleaning'], ['Dung', '/dung'], ['Milk Sales', '/milk-sales'],
  ['Breeding', '/breeding'], ['Water & Facilities', '/facilities'], ['Purchasing', '/purchasing'], ['Daily Closing', '/closing'],
  ['Health Centre', '/health'], ['Bills & Invoices', '/bills'], ['Employees', '/employees'], ['Approvals', '/approvals'],
  ['Inventory', '/inventory'], ['Pending Works', '/tasks'], ['Reports', '/reports'], ['Documents', '/documents'], ['Search', '/search'],
];

/** Entry points shown near the top of About: the three businesses and every ERP module. Viewing needs no login. */
export function BusinessModules() {
  return (
    <section id="modules" className="bg-white py-14" aria-labelledby="modules-title">
      <div className="max-w-6xl mx-auto px-4">
        <h2 id="modules-title" className="text-2xl md:text-3xl font-bold text-[#142B45]">Explore the businesses</h2>
        <p className="text-gray-600 mt-2 max-w-2xl">Browse records without signing in. Administrators sign in only when they add or change something.</p>
        <div className="grid md:grid-cols-3 gap-4 mt-6">
          {DIVISIONS.map(({ href, title, desc, icon: Icon }) => (
            <Link key={href} href={href} className="group rounded-2xl border border-gray-200 p-5 hover:border-[#C5A45A] hover:shadow-md transition-all">
              <span className="inline-flex p-2.5 rounded-xl bg-[#142B45] text-[#C5A45A]"><Icon className="w-5 h-5" aria-hidden="true" /></span>
              <h3 className="mt-3 font-semibold text-[#142B45] group-hover:underline">{title}</h3>
              <p className="text-sm text-gray-600 mt-1">{desc}</p>
            </Link>
          ))}
        </div>
        <div className="mt-8 flex items-center gap-2 text-sm font-semibold text-[#142B45]"><LayoutDashboard className="w-4 h-4" aria-hidden="true" />All modules</div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {MODULES.map(([label, href]) => (
            <li key={href}><Link href={href} className="inline-block px-3 py-1.5 rounded-full bg-gray-100 text-sm text-gray-700 hover:bg-[#142B45] hover:text-white transition-colors">{label}</Link></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
