import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { ENV_EXAMPLE_CONTENT, SUPABASE_SCHEMA_SQL } from '../data/javaProjectFiles';

export const SqlSetupView: React.FC = () => {
  const [copiedKey, setCopiedKey] = useState<'sql' | 'env' | null>(null);

  const handleCopy = async (key: 'sql' | 'env', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const steps = [
    {
      num: '01',
      title: 'Check Java 17 and Maven',
      body: 'Open your terminal or PowerShell and verify java -version reports 17.x and mvn -version is installed.',
    },
    {
      num: '02',
      title: 'Create Supabase Project & Run schema.sql',
      body: 'In Supabase Dashboard, open SQL Editor → New Query, paste the SQL script below, and click Run. This creates both tables, indexes, and the public activity-photos bucket with a 4 MB limit.',
    },
    {
      num: '03',
      title: 'Fill In Environment Variables (.env)',
      body: 'Unzip the downloaded project, copy .env.example to .env, and paste your Supabase JDBC URL, database password, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and your chosen admin login credentials. Never commit .env to Git.',
    },
    {
      num: '04',
      title: 'Export Variables & Run Spring Boot',
      body: 'On macOS/Linux run "set -a; source .env; set +a && mvn spring-boot:run". On Windows PowerShell load each key with SetEnvironmentVariable, then run "mvn spring-boot:run". Open http://localhost:8080.',
    },
  ];

  return (
    <section className="space-y-10">
      <div className="border-b border-[#E2DDD3] pb-6">
        <p className="text-xs font-medium text-[#78716C]">
          Supabase PostgreSQL · Supabase Storage · Local Run Checklist
        </p>
        <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
          Database Script &amp; Local Setup
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Follow these four simple steps to connect your downloaded Spring Boot 3 project to
          Supabase without storing any secrets in code or photos on your server disk.
        </p>
      </div>

      {/* Patient 4-step guide */}
      <div className="grid gap-6 md:grid-cols-2">
        {steps.map((step) => (
          <div
            key={step.num}
            className="rounded-xl border border-[#E2DDD3] bg-white p-6"
          >
            <span className="font-mono text-xs font-medium text-[#1E3A8A] tabular-nums">
              Step {step.num}
            </span>
            <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1C1917]">
              {step.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{step.body}</p>
          </div>
        ))}
      </div>

      {/* SQL Schema */}
      <div className="overflow-hidden rounded-xl border border-[#292524] bg-[#1C1917]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292524] bg-[#24201D] px-5 py-3.5">
          <div>
            <p className="font-mono text-xs font-medium text-[#F8F6F1]">database/schema.sql</p>
            <p className="mt-0.5 text-[11px] text-[#A8A29E]">
              Paste into Supabase SQL Editor to create tables, indexes, trigger, and storage bucket
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('sql', SUPABASE_SCHEMA_SQL)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#44403C] bg-[#292524] px-3 py-1.5 text-xs font-medium text-[#F8F6F1] transition-colors hover:bg-[#3A3532]"
          >
            {copiedKey === 'sql' ? (
              <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKey === 'sql' ? 'Copied' : 'Copy SQL'}
          </button>
        </div>
        <pre className="code-scroll max-h-[420px] overflow-auto p-5 font-mono text-xs leading-6 text-[#E7E5E4]">
          {SUPABASE_SCHEMA_SQL}
        </pre>
      </div>

      {/* .env.example */}
      <div className="overflow-hidden rounded-xl border border-[#292524] bg-[#1C1917]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292524] bg-[#24201D] px-5 py-3.5">
          <div>
            <p className="font-mono text-xs font-medium text-[#F8F6F1]">.env.example</p>
            <p className="mt-0.5 text-[11px] text-[#A8A29E]">
              Environment variable names used by application.yml and SecurityConfig.java
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('env', ENV_EXAMPLE_CONTENT)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#44403C] bg-[#292524] px-3 py-1.5 text-xs font-medium text-[#F8F6F1] transition-colors hover:bg-[#3A3532]"
          >
            {copiedKey === 'env' ? (
              <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKey === 'env' ? 'Copied' : 'Copy .env'}
          </button>
        </div>
        <pre className="code-scroll overflow-auto p-5 font-mono text-xs leading-6 text-[#E7E5E4]">
          {ENV_EXAMPLE_CONTENT}
        </pre>
      </div>
    </section>
  );
};
