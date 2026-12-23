'use client';

import { useState, useRef, useEffect, useMemo, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { FormField } from './FormField';
import { normalizeOptions, filterAndGroupOptions } from '../../../lib/searchableSelectUtils';

export function SearchableSelect({
  id,
  label,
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

  const triggerRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);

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

    const spaceBelow = viewportHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const availableHeight = openUpward ? spaceAbove - gap : spaceBelow - gap;
    const maxListHeight = Math.max(120, Math.min(260, availableHeight - 8));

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
  }, []);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
    if (returnFocus) {
      inputRef.current?.focus();
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    updateMenuPosition();
    setOpen(true);
    const selectedIdx = normalized.findIndex((o) => o.value === currentVal && !o.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : normalized.findIndex((o) => !o.disabled));
  }, [disabled, updateMenuPosition, normalized, currentVal]);

  const handleSelect = useCallback(
    (opt) => {
      if (!opt || opt.disabled) return;
      onChange?.(opt.value);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  const handleClear = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      if (open && searchable && query) {
        setQuery('');
        setActiveIndex(0);
        inputRef.current?.focus();
        return;
      }
      onChange?.('');
      setQuery('');
      inputRef.current?.focus();
    },
    [disabled, open, searchable, query, onChange]
  );

  const handleChevronToggle = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      if (open) {
        closeMenu(true);
      } else {
        openMenu();
        inputRef.current?.focus();
      }
    },
    [disabled, open, closeMenu, openMenu]
  );

  useEffect(() => {
    if (!open) return;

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
  }, [open, updateMenuPosition, closeMenu]);

  useEffect(() => {
    if (!open) return;
    const firstEnabled = filtered.findIndex((o) => !o.disabled);
    setActiveIndex((prev) => {
      if (prev >= 0 && prev < filtered.length && !filtered[prev]?.disabled) {
        return prev;
      }
      return firstEnabled;
    });
  }, [open, filtered]);

  useEffect(() => {
    if (open && activeIndex >= 0 && optionRefs.current[activeIndex]) {
      optionRefs.current[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const moveHighlight = useCallback(
    (step) => {
      if (filtered.length === 0) return;
      let idx = activeIndex;
      for (let i = 0; i < filtered.length; i++) {
        idx = (idx + step + filtered.length) % filtered.length;
        if (!filtered[idx].disabled) {
          setActiveIndex(idx);
          return;
        }
      }
    },
    [filtered, activeIndex]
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
        if (activeIndex >= 0 && filtered[activeIndex]) {
          handleSelect(filtered[activeIndex]);
        }
      } else if (e.key === 'Tab') {
        closeMenu(false);
      }
    },
    [disabled, open, searchable, openMenu, closeMenu, moveHighlight, activeIndex, filtered, handleSelect]
  );

  const selectedLabel = selectedOption
    ? (selectedOption.displayLabel || selectedOption.label)
    : '';

  const inputPlaceholder = open
    ? (selectedLabel || (searchable ? (searchPlaceholder || placeholder) : placeholder))
    : (selectedLabel ? '' : placeholder);

  const showClear =
    !disabled &&
    ((open && searchable && query.length > 0) || (clearable && Boolean(currentVal)));

  const clearTitle = open && searchable && query.length > 0
    ? 'Aramayı temizle'
    : 'Seçimi temizle';

  const triggerClasses = [
    'ui-control',
    'ui-combo__trigger',
    open ? 'ui-combo__trigger--open' : '',
    disabled ? 'ui-combo__trigger--disabled' : '!cursor-pointer',
    error ? 'ui-control--error' : '',
    triggerClassName,
  ]
    .filter(Boolean)
    .join(' ');

  let flatIndex = -1;
  optionRefs.current = [];

  const popover =
    open && menuStyle && typeof document !== 'undefined'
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
              {filtered.length === 0 ? (
                <div className="ui-combo__empty">{emptyText}</div>
              ) : (
                groups.map((grp, gIdx) => (
                  <div key={grp.group || `g-${gIdx}`} className="ui-combo__group">
                    {grp.group && (
                      <div className="ui-combo__group-label" role="presentation">
                        {grp.group}
                      </div>
                    )}
                    {grp.options.map((opt) => {
                      flatIndex += 1;
                      const currentIdx = flatIndex;
                      const isSelected = opt.value === currentVal;
                      const isActive = currentIdx === activeIndex;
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
                          onMouseDown={(e) => e.preventDefault()}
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
                ))
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  const comboEl = (
    <div className="ui-combo">
      <div
        ref={triggerRef}
        className={triggerClasses}
        onMouseDown={(e) => {
          if (disabled) return;
          if (e.target !== inputRef.current) {
            e.preventDefault();
            inputRef.current?.focus();
          }
        }}
        onClick={() => {
          if (disabled) return;
          if (!searchable) {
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
          {!open && selectedLabel && (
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
              open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
            }
            disabled={disabled}
            readOnly={!searchable}
            autoComplete="off"
            className={`ui-combo__input${!searchable ? ' ui-combo__input--readonly' : ''}${disabled ? '' : ' !cursor-pointer'}`}
            value={open && searchable ? query : ''}
            placeholder={inputPlaceholder}
            onChange={(e) => {
              if (!searchable || disabled) return;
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
              onMouseDown={handleClear}
              onClick={(e) => e.stopPropagation()}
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
            onMouseDown={handleChevronToggle}
            onClick={(e) => e.stopPropagation()}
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
