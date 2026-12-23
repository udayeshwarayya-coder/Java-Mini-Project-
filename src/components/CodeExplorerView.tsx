import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Copy, Check, Download, FolderTree, FileCode2 } from 'lucide-react';
import { FOLDER_STRUCTURE_TEXT, JAVA_PROJECT_FILES } from '../data/javaProjectFiles';
import type { ProjectFile } from '../types';

const LAYER_FILTERS: Array<{ key: 'all' | ProjectFile['layer']; label: string }> = [
  { key: 'all', label: 'All Files' },
  { key: 'config', label: 'Config & Maven' },
  { key: 'model', label: 'Model' },
  { key: 'dto', label: 'DTO' },
  { key: 'repository', label: 'Repository' },
  { key: 'service', label: 'Service' },
  { key: 'controller', label: 'Controller' },
  { key: 'exception', label: 'Exceptions' },
  { key: 'templates', label: 'Thymeleaf' },
  { key: 'static', label: 'CSS & 3D JS' },
];

export const CodeExplorerView: React.FC = () => {
  const [layerFilter, setLayerFilter] = useState<'all' | ProjectFile['layer']>('all');
  const [selectedPath, setSelectedPath] = useState<string>(
    'src/main/java/in/edu/vtu/deptreport/service/impl/SupabaseStorageServiceImpl.java'
  );
  const [showTree, setShowTree] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const visibleFiles = useMemo(() => {
    if (layerFilter === 'all') return JAVA_PROJECT_FILES;
    return JAVA_PROJECT_FILES.filter((f) => f.layer === layerFilter);
  }, [layerFilter]);

  const activeFile = useMemo(() => {
    return (
      visibleFiles.find((f) => f.path === selectedPath) ??
      visibleFiles[0] ??
      JAVA_PROJECT_FILES[0]
    );
  }, [visibleFiles, selectedPath]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(showTree ? FOLDER_STRUCTURE_TEXT : activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('dept-activity-report-generator');
      if (root) {
        JAVA_PROJECT_FILES.forEach((file) => {
          root.file(file.path, file.content);
        });
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'dept-activity-report-generator-spring-boot.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const codeLines = (showTree ? FOLDER_STRUCTURE_TEXT : activeFile.content).split('\n');

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium text-[#78716C]">
            Java 17 · Spring Boot 3.3.5 · Maven · Thymeleaf · Spring Data JPA
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
            Complete Spring Boot Source Code
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Every layer ({JAVA_PROJECT_FILES.length} complete files, zero placeholders) organized
            with OOP interfaces, DTO validation, Spring Security, and Supabase Storage uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowTree((prev) => !prev)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
          >
            <FolderTree className="h-4 w-4" />
            {showTree ? 'View Source Files' : 'Folder Structure'}
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172E6E] disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Preparing ZIP...' : 'Download Project ZIP'}
          </button>
        </div>
      </div>

      {!showTree && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#F1EDE5] p-1">
          {LAYER_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setLayerFilter(item.key);
                const first =
                  item.key === 'all'
                    ? JAVA_PROJECT_FILES[0]
                    : JAVA_PROJECT_FILES.find((f) => f.layer === item.key);
                if (first) setSelectedPath(first.path);
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                layerFilter === item.key
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* File List Sidebar */}
        {!showTree && (
          <aside className="rounded-xl border border-[#E2DDD3] bg-white p-3 lg:col-span-4">
            <div className="max-h-[560px] space-y-1 overflow-y-auto">
              {visibleFiles.map((file) => {
                const fileName = file.path.split('/').pop() ?? file.path;
                const active = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-[#1C1917] hover:bg-[#F8F6F1]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FileCode2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-white/80' : 'text-[#78716C]'
                        }`}
                      />
                      <span className="truncate font-mono text-xs font-medium">{fileName}</span>
                    </div>
                    <p
                      className={`mt-1 truncate text-[11px] ${
                        active ? 'text-white/75' : 'text-[#78716C]'
                      }`}
                    >
                      {file.layer} · {file.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Code Viewer Pane */}
        <div
          className={`overflow-hidden rounded-xl border border-[#292524] bg-[#1C1917] ${
            showTree ? 'lg:col-span-12' : 'lg:col-span-8'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292524] bg-[#24201D] px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-[#F8F6F1]">
                {showTree ? 'Project Folder Structure' : activeFile.path}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#A8A29E]">
                {showTree
                  ? 'Standard Maven layered OOP directory layout'
                  : activeFile.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#44403C] bg-[#292524] px-3 py-1.5 text-xs font-medium text-[#F8F6F1] transition-colors hover:bg-[#3A3532]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#86EFAC]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="code-scroll max-h-[540px] overflow-auto p-4 font-mono text-xs leading-6 text-[#E7E5E4]">
            <table className="w-full border-collapse">
              <tbody>
                {codeLines.map((line, index) => (
                  <tr key={index} className="align-top">
                    <td className="select-none pr-4 text-right text-[#78716C] tabular-nums">
                      {index + 1}
                    </td>
                    <td className="whitespace-pre">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
