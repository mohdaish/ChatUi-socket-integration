import { Download } from "lucide-react";
import React, { useState, useMemo } from "react";

function fileIcon(name) {
  const ext = (name?.split(".").pop() || "").toLowerCase();
  if (ext === "pdf") return "📄";
  if (ext === "fig" || ext === "sketch") return "🎨";
  if (ext === "zip" || ext === "rar") return "🗜️";
  if (["png", "jpg", "jpeg", "gif", "svg"].includes(ext)) return "🖼️";
  if (["mp4", "mov"].includes(ext)) return "🎞️";
  if (["mp3", "wav"].includes(ext)) return "🎵";
  if (ext === "js") return "🟨";
  return "📁";
}

export default function Attachments({ messages = [], onPreview }) {
  // Normalize to consistent shape and filter out entries without files
  const normalized = useMemo(() => {
    return messages
      .map((m) => {
        const fileFromField = m.file || {};
        const url = fileFromField?.url || m.fileUrl || fileFromField?.data || null;
        const type = fileFromField?.type || m.fileType || null;
        const name =
          fileFromField?.name ||
          m.file?.name ||
          m.fileName ||
          m.message ||
          (url ? url.split("/").pop() : "attachment");

        if (!url) return null;

        return {
          _id: m._id,
          id: m.id,
          timestamp: m.timestamp || m.createdAt || null,
          file: {
            url,
            type,
            name,
          },
        };
      })
      .filter(Boolean);
  }, [messages]);

  // Deduplicate by _id / id / url
  const unique = useMemo(() => {
    const seen = new Set();
    return normalized.filter((m) => {
      const key = m._id || m.id || m.file.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [normalized]);

  const media = unique.filter(
    (m) =>
      m.file.type?.startsWith("image/") || m.file.type?.startsWith("video/")
  );
  const attachments = unique.filter(
    (m) =>
      !(
        m.file.type?.startsWith("image/") ||
        m.file.type?.startsWith("video/")
      )
  );

  // preview fallback if parent doesn't provide onPreview
  const [preview, setPreview] = useState(null);

  const handlePreview = (item) => {
    if (typeof onPreview === "function") {
      onPreview(item);
    } else {
      setPreview(item);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b font-semibold text-lg">Media & Attachments</div>

      <div className="p-4 overflow-y-auto flex-1">
        {/* Media */}
        <div>
          <h4 className="font-medium mb-2">Media ({media.length})</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3">

            {media.length ? (
              media.map((m) => {
                const key = m._id || m.id || m.file.url;
                const isImage = m.file.type?.startsWith("image/");
                return isImage ? (
                  <img
                    key={key}
                    src={m.file.url}
                    alt={m.file.name}
                    className="w-full aspect-square object-cover rounded-lg cursor-pointer"
                    onClick={() =>
                      handlePreview({
                        type: "image",
                        src: m.file.url,
                        name: m.file.name,
                      })
                    }
                  />
                ) : (
                  <video
                    key={key}
                    src={m.file.url}
                    className="w-full aspect-square object-cover rounded-lg cursor-pointer"
                    onClick={() =>
                      handlePreview({
                        type: "video",
                        src: m.file.url,
                        name: m.file.name,
                      })
                    }
                  />
                );
              })
            ) : (
              <div className="text-sm text-gray-400">No media yet</div>
            )}
          </div>
        </div>

        {/* Attachments */}
        <div className="mt-6">
          <h4 className="font-medium mb-3">Attachments ({attachments.length})</h4>
          <div className="space-y-2">
            {attachments.length ? (
              attachments.map((m) => {
                const key = m._id || m.id || m.file.url;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-white p-2 rounded-lg border hover:shadow-sm transition"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="text-2xl flex-shrink-0">{fileIcon(m.file.name)}</div>
                      <div className="flex flex-col min-w-0 max-w-[200px] overflow-hidden">
                        <div className="text-sm font-medium text-gray-900 truncate">
                          {m.file.name}
                        </div>
                        <div className="text-xs text-gray-400 truncate">
                          {m.file.type || ""}
                        </div>
                      </div>
                    </div>
                    <div>
                      <a
                        href={m.file.url}
                        download={m.file.name}
                        className="flex-shrink-0 ml-2 text-sm text-gray-600 hover:text-black"
                        title="Download"
                      >
                        <Download size={18} />
                      </a>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-sm text-gray-400">No attachments</div>
            )}
          </div>
        </div>
      </div>

      {/* Preview modal only if parent didn't supply onPreview */}
      {!onPreview && preview && (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
          <button className="absolute top-4 right-4 text-white text-2xl hover:text-red-400" onClick={() => setPreview(null)}>✕</button>
          {preview.type === "image" ? (
            <img src={preview.src} alt={preview.name} className="max-h-[90%] max-w-[90%] rounded-lg cursor-zoom-in" />
          ) : (
            <video src={preview.src} controls autoPlay className="max-h-[90%] max-w-[90%] rounded-lg" />
          )}
          <a href={preview.src} download={preview.name} className="absolute bottom-6 right-6 bg-white text-black px-4 py-2 rounded-lg shadow hover:bg-gray-200">
            <Download size={18} className="inline mr-1" /> Download
          </a>
        </div>
      )}
    </div>
  );
}
