"use client";

import { useEffect, useMemo, useState } from "react";

type HomePopupViewItem = {
  id: string;
  title: string;
  enabled: boolean;
  imageUrl: string;
  linkUrl: string | null;
  width: number;
  height: number;
  positionX: number;
  positionY: number;
  todayHideEnabled: boolean;
  sortOrder: number;
  updatedAt: string;
};

type HomePopupLayerProps = {
  popups: HomePopupViewItem[];
};

const STORAGE_KEY_PREFIX = "home-popup-hide-until:";

function getStorageKey(id: string) {
  return `${STORAGE_KEY_PREFIX}${id}`;
}

function getEndOfTodayTimestamp() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return end.getTime();
}

function isHiddenPopup(id: string) {
  if (typeof window === "undefined") return false;

  const storedValue = window.localStorage.getItem(getStorageKey(id));
  if (!storedValue) return false;

  const expiresAt = Number(storedValue);
  if (!Number.isFinite(expiresAt)) {
    window.localStorage.removeItem(getStorageKey(id));
    return false;
  }

  if (Date.now() > expiresAt) {
    window.localStorage.removeItem(getStorageKey(id));
    return false;
  }

  return true;
}

function normalizePopupLinkUrl(linkUrl: string | null) {
  const trimmed = typeof linkUrl === "string" ? linkUrl.trim() : "";

  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  return `https://${trimmed}`;
}

export default function HomePopupLayer({ popups }: HomePopupLayerProps) {
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const nextHiddenIds = popups
      .filter((popup) => isHiddenPopup(popup.id))
      .map((popup) => popup.id);
    setHiddenIds(nextHiddenIds);
  }, [popups]);

  const visiblePopups = useMemo(() => {
    return popups.filter((popup) => !hiddenIds.includes(popup.id));
  }, [hiddenIds, popups]);

  function hidePopup(id: string) {
    setHiddenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function handleHideToday(id: string) {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        getStorageKey(id),
        String(getEndOfTodayTimestamp())
      );
    }

    hidePopup(id);
  }

  function handleOpenLink(linkUrl: string | null) {
    if (typeof window === "undefined") {
      return;
    }

    const normalizedLinkUrl = normalizePopupLinkUrl(linkUrl);

    if (!normalizedLinkUrl) {
      return;
    }

    window.open(normalizedLinkUrl, "_blank", "noopener,noreferrer");
  }

  if (!mounted || visiblePopups.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-[120]">
      {visiblePopups.map((popup) => {
        const normalizedLinkUrl = normalizePopupLinkUrl(popup.linkUrl);
        const hasLink = Boolean(normalizedLinkUrl);

        return (
          <section
            key={popup.id}
            className="pointer-events-auto fixed overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.24)]"
            style={{
              top: popup.positionY,
              left: popup.positionX,
              width: popup.width,
              height: popup.height,
            }}
            aria-label={popup.title || "메인 팝업"}
          >
            <div className="flex items-center justify-end border-b border-slate-200 bg-slate-50 px-4 py-3">
              <button
                type="button"
                onClick={() => hidePopup(popup.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
                aria-label={`${popup.title || "메인 팝업"} 닫기`}
              >
                ×
              </button>
            </div>

            <div className="flex h-[calc(100%-56px)] flex-col bg-white">
              <button
                type="button"
                onClick={() => handleOpenLink(popup.linkUrl)}
                disabled={!hasLink}
                className={[
                  "relative block w-full flex-1 overflow-hidden bg-white text-left",
                  hasLink ? "cursor-pointer" : "cursor-default",
                ].join(" ")}
                aria-label={hasLink ? `${popup.title || "메인 팝업"} 링크 새 창 열기` : popup.title || "메인 팝업"}
              >
                <img
                  src={popup.imageUrl}
                  alt={popup.title || "메인 팝업 이미지"}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                  style={{ imageRendering: "auto" }}
                />
              </button>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-3 py-2">
                <div className="flex items-center gap-2">
                  {popup.todayHideEnabled ? (
                    <button
                      type="button"
                      onClick={() => handleHideToday(popup.id)}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      오늘 하루 보지 않기
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => hidePopup(popup.id)}
                    className="inline-flex h-8 items-center justify-center rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-700"
                  >
                    닫기
                  </button>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
