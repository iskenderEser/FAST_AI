'use client';

import { useState, useRef, useEffect, useMemo, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { FormField } from './FormField';
import { normalizeOptions, filterAndGroupOptions } from '../../../lib/searchableSelectUtils';

const MOBILE_SHEET_MAX_WIDTH = 640;

export function SearchableSelect({
  id,
  label,
  sheetTitle,
  labelVariant = 'default',
  required = false,
  hint,
  error,
  value = '',
  onChange,
  options = [],
  placeholder = 'Seçiniz...',
  searchPlaceholder = 'Ara...',
  emptyText = 'Sonuç bulunamadı',
  searchable = true,
  clearable = true,
  preserveLegacyValue = true,
  disabled = false,
  maxMenuHeight = 360,
  maxRenderedOptions = 0,
  multilineTrigger = false,
  className = '',
  triggerClassName = '',
}) {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [sheetViewport, setSheetViewport] = useState(null);

  const triggerRef = useRef(null);
  const inputRef = useRef(null);
  const sheetInputRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(max-width: ${MOBILE_SHEET_MAX_WIDTH}px)`);
    const update = () => setIsMobileSheet(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const currentVal = value !== undefined && value !== null ? String(value) : '';

  const normalized = useMemo(
    () => normalizeOptions(options, currentVal, preserveLegacyValue),
    [options, currentVal, preserveLegacyValue]
  );

  const selectedOption = useMemo(
    () => normalized.find((o) => o.value === currentVal) || null,
    [normalized, currentVal]
  );

  const { filtered, groups } = useMemo(
    () => filterAndGroupOptions(normalized, query),
    [normalized, query]
  );

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const margin = 8;
    const gap = 4;

    const targetMaxHeight = Math.max(160, Number(maxMenuHeight) || 360);
    const spaceBelow = viewportHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const minPreferredSpace = Math.min(targetMaxHeight, 336);
    const openUpward = spaceBelow < minPreferredSpace && spaceAbove > spaceBelow + 48;
    const availableHeight = openUpward ? spaceAbove - gap : spaceBelow - gap;
    const maxListHeight = Math.max(140, Math.min(targetMaxHeight, availableHeight - 8));

    const width = Math.min(Math.max(rect.width, 200), viewportWidth - margin * 2);
    let left = rect.left;
    if (left + width > viewportWidth - margin) {
      left = Math.max(margin, viewportWidth - margin - width);
    }

    if (openUpward) {
      setMenuStyle({
        position: 'fixed',
        left: `${left}px`,
        bottom: `${viewportHeight - rect.top + gap}px`,
        width: `${width}px`,
        maxListHeight: `${maxListHeight}px`,
      });
    } else {
      setMenuStyle({
        position: 'fixed',
        top: `${rect.bottom + gap}px`,
        left: `${left}px`,
        width: `${width}px`,
        maxListHeight: `${maxListHeight}px`,
      });
    }
  }, [maxMenuHeight]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
    setSheetViewport(null);
    if (returnFocus && !isMobileSheet) {
      inputRef.current?.focus();
    }
  }, [isMobileSheet]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const mobileNow =
      typeof window !== 'undefined' && window.innerWidth <= MOBILE_SHEET_MAX_WIDTH;
    setIsMobileSheet(mobileNow);
    if (!mobileNow) {
      updateMenuPosition();
    } else if (typeof window !== 'undefined' && window.visualViewport) {
      const vv = window.visualViewport;
      setSheetViewport({
        top: `${Math.max(0, vv.offsetTop)}px`,
        height: `${vv.height}px`,
      });
    }
    setOpen(true);
    const selectedIdx = normalized.findIndex((o) => o.value === currentVal && !o.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : normalized.findIndex((o) => !o.disabled));
  }, [disabled, updateMenuPosition, normalized, currentVal]);

  const handleSelect = useCallback(
    (opt) => {
      if (!opt || opt.disabled) return;
      onChange?.(opt.value);
      closeMenu(!isMobileSheet);
    },
    [onChange, closeMenu, isMobileSheet]
  );

  const handleClear = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      if (open && searchable && query) {
        setQuery('');
        setActiveIndex(0);
        if (isMobileSheet) sheetInputRef.current?.focus();
        else inputRef.current?.focus();
        return;
      }
      onChange?.('');
      setQuery('');
      if (!isMobileSheet) {
        inputRef.current?.focus();
      }
    },
    [disabled, open, searchable, query, onChange, isMobileSheet]
  );

  const handleChevronToggle = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      if (open) {
        closeMenu(!isMobileSheet);
      } else {
        openMenu();
        if (!isMobileSheet && (typeof window === 'undefined' || window.innerWidth > MOBILE_SHEET_MAX_WIDTH)) {
          inputRef.current?.focus();
        }
      }
    },
    [disabled, open, closeMenu, openMenu, isMobileSheet]
  );

  useEffect(() => {
    if (!open || !isMobileSheet || typeof window === 'undefined') {
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const vv = window.visualViewport;
    const syncViewport = () => {
      if (!vv) return;
      setSheetViewport({
        top: `${Math.max(0, vv.offsetTop)}px`,
        height: `${vv.height}px`,
      });
    };

    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    function handleEscape(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(false);
      }
    }
    document.addEventListener('keydown', handleEscape, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
      document.removeEventListener('keydown', handleEscape, true);
    };
  }, [open, isMobileSheet, closeMenu]);

  useEffect(() => {
    if (!open || isMobileSheet) return;

    updateMenuPosition();

    function handlePointerDown(e) {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      closeMenu(false);
    }

    function handleReposition(e) {
      if (menuRef.current && e?.target && menuRef.current.contains(e.target)) {
        return;
      }
      updateMenuPosition();
    }

    function handleEscapeCapture(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    }

    document.addEventListener('keydown', handleEscapeCapture, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('keydown', handleEscapeCapture, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, isMobileSheet, updateMenuPosition, closeMenu]);

  const effectiveActiveIndex = useMemo(() => {
    if (!open || filtered.length === 0) return -1;
    if (activeIndex >= 0 && activeIndex < filtered.length && !filtered[activeIndex]?.disabled) {
      return activeIndex;
    }
    return filtered.findIndex((o) => !o.disabled);
  }, [open, filtered, activeIndex]);

  useEffect(() => {
    if (open && effectiveActiveIndex >= 0 && optionRefs.current[effectiveActiveIndex]) {
      optionRefs.current[effectiveActiveIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [open, effectiveActiveIndex]);

  const visibleCountLimit = maxRenderedOptions > 0 ? maxRenderedOptions : filtered.length;

  const moveHighlight = useCallback(
    (step) => {
      const limit = Math.min(filtered.length, visibleCountLimit);
      if (limit === 0) return;
      let idx = effectiveActiveIndex >= 0 && effectiveActiveIndex < limit ? effectiveActiveIndex : 0;
      for (let i = 0; i < limit; i++) {
        idx = (idx + step + limit) % limit;
        if (!filtered[idx].disabled) {
          setActiveIndex(idx);
          return;
        }
      }
    },
    [filtered, visibleCountLimit, effectiveActiveIndex]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (disabled) return;

      if (!open) {
        if (
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp' ||
          e.key === 'Enter' ||
          (!searchable && e.key === ' ')
        ) {
          e.preventDefault();
          openMenu();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveHighlight(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveHighlight(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (effectiveActiveIndex >= 0 && filtered[effectiveActiveIndex]) {
          handleSelect(filtered[effectiveActiveIndex]);
        }
      } else if (e.key === 'Tab') {
        closeMenu(false);
      }
    },
    [disabled, open, searchable, openMenu, closeMenu, moveHighlight, effectiveActiveIndex, filtered, handleSelect]
  );

  const selectedLabel = selectedOption
    ? (selectedOption.displayLabel || selectedOption.label)
    : '';

  const inputPlaceholder = open && !isMobileSheet
    ? (selectedLabel || (searchable ? (searchPlaceholder || placeholder) : placeholder))
    : (selectedLabel ? '' : placeholder);

  const showClear =
    !disabled &&
    ((open && !isMobileSheet && searchable && query.length > 0) || (clearable && Boolean(currentVal)));

  const clearTitle = open && !isMobileSheet && searchable && query.length > 0
    ? 'Aramayı temizle'
    : 'Seçimi temizle';

  const triggerClasses = [
    'ui-control',
    'ui-combo__trigger',
    multilineTrigger ? 'ui-combo__trigger--multiline' : '',
    open ? 'ui-combo__trigger--open' : '',
    disabled ? 'ui-combo__trigger--disabled' : '!cursor-pointer',
    error ? 'ui-control--error' : '',
    triggerClassName,
  ]
    .filter(Boolean)
    .join(' ');

  let flatIndex = -1;

  const renderOptionsList = () => {
    if (filtered.length === 0) {
      return <div className="ui-combo__empty">{emptyText}</div>;
    }

    let remaining = visibleCountLimit;
    const truncatedCount = Math.max(0, filtered.length - visibleCountLimit);

    return (
      <>
        {groups.map((grp, gIdx) => {
          if (remaining <= 0) return null;
          const visibleGroupOptions = grp.options.slice(0, remaining);
          remaining -= visibleGroupOptions.length;
          if (visibleGroupOptions.length === 0) return null;

          return (
            <div key={grp.group || `g-${gIdx}`} className="ui-combo__group">
              {grp.group && (
                <div className="ui-combo__group-label" role="presentation">
                  {grp.group}
                </div>
              )}
              {visibleGroupOptions.map((opt) => {
                flatIndex += 1;
                const currentIdx = flatIndex;
                const isSelected = opt.value === currentVal;
                const isActive = currentIdx === effectiveActiveIndex;
                const optionClass = [
                  'ui-combo__option',
                  isSelected ? 'ui-combo__option--selected' : '',
                  isActive ? 'ui-combo__option--active' : '',
                  opt.disabled ? 'ui-combo__option--disabled' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div
                    key={`${opt.value}-${currentIdx}`}
                    id={`${listboxId}-opt-${currentIdx}`}
                    ref={(node) => {
                      optionRefs.current[currentIdx] = node;
                    }}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={opt.disabled}
                    className={optionClass}
                    onMouseEnter={() => !opt.disabled && setActiveIndex(currentIdx)}
                    onMouseDown={(e) => {
                      if (!isMobileSheet) e.preventDefault();
                    }}
                    onClick={() => handleSelect(opt)}
                  >
                    <span className="ui-combo__option-label">{opt.label}</span>
                    {isSelected && (
                      <span className="ui-combo__check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
        {truncatedCount > 0 && (
          <div className="ui-combo__more-hint">
            +{truncatedCount} ürün daha var — daraltmak için ürün adı veya etken madde yazın
          </div>
        )}
      </>
    );
  };

  const popover =
    open && typeof document !== 'undefined'
      ? isMobileSheet
        ? createPortal(
            <div
              className="ui-combo-sheet-backdrop"
              style={sheetViewport ? { top: sheetViewport.top, height: sheetViewport.height, bottom: 'auto' } : undefined}
              onClick={(e) => {
                if (e.target === e.currentTarget) closeMenu(false);
              }}
            >
              <div
                ref={menuRef}
                className="ui-combo-sheet"
                role="dialog"
                aria-modal="true"
                aria-label={sheetTitle || (typeof label === 'string' && label ? label : 'Seçim listesi')}
              >
                <div className="ui-combo-sheet__header">
                  <span className="ui-combo-sheet__title">
                    {sheetTitle || (typeof label === 'string' && label ? label : placeholder)}
                  </span>
                  <button
                    type="button"
                    className="ui-combo-sheet__close"
                    onClick={() => closeMenu(false)}
                    aria-label="Kapat"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                {searchable && (
                  <div className="ui-combo-sheet__search">
                    <Search size={16} className="ui-combo-sheet__search-icon" aria-hidden="true" />
                    <input
                      ref={sheetInputRef}
                      type="search"
                      inputMode="search"
                      enterKeyHint="search"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="ui-combo-sheet__search-input"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setActiveIndex(0);
                      }}
                      placeholder={searchPlaceholder || 'Ara...'}
                    />
                    {query.length > 0 && (
                      <button
                        type="button"
                        className="ui-combo-sheet__search-clear"
                        onClick={() => {
                          setQuery('');
                          setActiveIndex(0);
                          sheetInputRef.current?.focus();
                        }}
                        aria-label="Aramayı temizle"
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                <div
                  id={listboxId}
                  role="listbox"
                  className="ui-combo__list ui-combo-sheet__list"
                >
                  {renderOptionsList()}
                </div>
              </div>
            </div>,
            document.body
          )
        : menuStyle
          ? createPortal(
              <div
                ref={menuRef}
                className="ui-combo__menu"
                style={{
                  position: menuStyle.position,
                  top: menuStyle.top,
                  bottom: menuStyle.bottom,
                  left: menuStyle.left,
                  width: menuStyle.width,
                }}
              >
                <div
                  id={listboxId}
                  role="listbox"
                  className="ui-combo__list"
                  style={{ maxHeight: menuStyle.maxListHeight }}
                >
                  {renderOptionsList()}
                </div>
              </div>,
              document.body
            )
          : null
      : null;

  const comboEl = (
    <div className="ui-combo">
      <div
        ref={triggerRef}
        className={triggerClasses}
        onMouseDown={(e) => {
          if (disabled || isMobileSheet) return;
          if (e.target !== inputRef.current) {
            e.preventDefault();
            inputRef.current?.focus();
          }
        }}
        onClick={() => {
          if (disabled) return;
          if (isMobileSheet || !searchable) {
            if (open) closeMenu(false);
            else openMenu();
            return;
          }
          if (!open) {
            openMenu();
          }
        }}
      >
        <div className="ui-combo__input-wrap">
          {(!open || isMobileSheet) && selectedLabel && (
            <span className="ui-combo__value">{selectedLabel}</span>
          )}
          <input
            ref={inputRef}
            id={controlId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-autocomplete={searchable ? 'list' : 'none'}
            aria-controls={open ? listboxId : undefined}
            aria-activedescendant={
              open && effectiveActiveIndex >= 0 ? `${listboxId}-opt-${effectiveActiveIndex}` : undefined
            }
            disabled={disabled}
            readOnly={!searchable || isMobileSheet}
            autoComplete="off"
            className={`ui-combo__input${!searchable || isMobileSheet ? ' ui-combo__input--readonly' : ''}${disabled ? '' : ' !cursor-pointer'}`}
            value={open && !isMobileSheet && searchable ? query : ''}
            placeholder={inputPlaceholder}
            onChange={(e) => {
              if (!searchable || disabled || isMobileSheet) return;
              setQuery(e.target.value);
              setActiveIndex(0);
              if (!open) {
                openMenu();
              }
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        <span className="ui-combo__icons">
          {showClear && (
            <button
              type="button"
              tabIndex={-1}
              className="ui-combo__clear"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              title={clearTitle}
              aria-label={clearTitle}
            >
              ×
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            className="ui-combo__chevron-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleChevronToggle}
            aria-label={open ? 'Listeyi kapat' : 'Listeyi aç'}
          >
            <span
              className={`ui-combo__chevron${open ? ' ui-combo__chevron--open' : ''}`}
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
        </span>
      </div>
      {popover}
    </div>
  );

  if (!label && !hint && !error) {
    return comboEl;
  }

  return (
    <FormField
      label={label}
      htmlFor={controlId}
      labelVariant={labelVariant}
      required={required}
      hint={hint}
      error={error}
      className={className}
    >
      {comboEl}
    </FormField>
  );
}
