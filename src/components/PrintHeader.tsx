import React from 'react';
import { useErp } from '../context/ErpContext';
import { formatDateTime } from '../utils/erpLogic';
import { BRAND_BANNER_SRC } from '../constants/branding';

interface PrintHeaderProps {
  title: string;
  subtitle?: string;
}

export function PrintHeader({ title, subtitle }: PrintHeaderProps) {
  const { db, currentUser } = useErp();
  const logoSrc = db.settings.logoDataUrl || BRAND_BANNER_SRC;

  return (
    <div className="hidden print:block border-b-2 border-[#0A2259] pb-3 mb-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src={logoSrc}
            alt={db.settings.companyName}
            referrerPolicy="no-referrer"
            className="h-12 w-auto object-contain"
          />
          <div>
            <p className="font-display text-base font-extrabold uppercase tracking-tight text-slate-900">
              {db.settings.companyName}
            </p>
            <p className="text-[11px] text-slate-600">
              {db.settings.address} · Tel: {db.settings.phone} · {db.settings.email}
            </p>
          </div>
        </div>
        <div className="text-right text-[11px] text-slate-600 shrink-0">
          <p className="font-mono">Printed: {formatDateTime(new Date().toISOString())}</p>
          {currentUser && <p>Prepared by: {currentUser.name}</p>}
        </div>
      </div>

      <div className="mt-3 pt-2 border-t border-slate-200">
        <h2 className="text-lg font-display font-bold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
