'use client';

import { useMemo, useState } from 'react';
import {
    PERMISSION_GROUPS,
    SIDEBAR_ACCESS_COMPONENTS,
    getComponentById,
    isPermissionEnabled,
} from '@/lib/storeDashboardPermissions';
import { canEditDashboardArea } from '@/lib/storeViewOnly';

function editState(value = {}) {
    return value?.edit && typeof value.edit === 'object' ? value.edit : {};
}

export default function PermissionPicker({ value = {}, onChange, compact = false }) {
    const [openGroups, setOpenGroups] = useState(() =>
        Object.fromEntries(PERMISSION_GROUPS.map((group) => [group.id, group.id === 'store']))
    );

    const viewCount = useMemo(
        () => SIDEBAR_ACCESS_COMPONENTS.filter((component) => !component.action && isPermissionEnabled(value, component.id)).length,
        [value]
    );
    const editCount = useMemo(
        () => SIDEBAR_ACCESS_COMPONENTS.filter((component) => canEditDashboardArea(value, component.id)).length,
        [value]
    );
    const pageCount = SIDEBAR_ACCESS_COMPONENTS.filter((component) => !component.action).length;

    const setView = (id, checked) => {
        const edit = { ...editState(value), [id]: checked ? editState(value)[id] === true : false };
        onChange({ ...value, [id]: checked, edit });
    };

    const setEdit = (component, checked) => {
        if (component.action) {
            onChange({ ...value, [component.id]: checked });
            return;
        }
        const edit = { ...editState(value), [component.id]: checked };
        onChange({
            ...value,
            [component.id]: checked ? true : value[component.id],
            edit,
        });
    };

    const setMany = (ids, mode) => {
        const next = { ...value, edit: { ...editState(value) } };
        ids.forEach((id) => {
            const component = getComponentById(id);
            if (!component) return;
            if (component.action) {
                next[component.id] = mode === 'edit';
                return;
            }
            if (mode === 'none') {
                next[id] = false;
                next.edit[id] = false;
            } else if (mode === 'view') {
                next[id] = true;
                next.edit[id] = false;
            } else if (mode === 'edit') {
                next[id] = true;
                next.edit[id] = true;
            }
        });
        onChange(next);
    };

    const toggleGroupOpen = (groupId) => {
        setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
    };

    return (
        <div className="space-y-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                <p className="text-sm font-semibold text-slate-900">View or edit</p>
                <p className="mt-0.5 text-xs leading-snug text-slate-600">
                    View lets this person open the area. Edit lets them change it. Edit also turns View on.
                </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">{viewCount}</span> of {pageCount} can view
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-semibold text-slate-900">{editCount}</span> can edit
                </p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setMany(SIDEBAR_ACCESS_COMPONENTS.map((component) => component.id), 'view')} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">View all</button>
                    <button type="button" onClick={() => setMany(SIDEBAR_ACCESS_COMPONENTS.map((component) => component.id), 'edit')} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">Edit all</button>
                    <button type="button" onClick={() => setMany(SIDEBAR_ACCESS_COMPONENTS.map((component) => component.id), 'none')} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">Clear all</button>
                </div>
            </div>

            <div className="space-y-2">
                {PERMISSION_GROUPS.map((group) => {
                    const groupComponents = group.componentIds.map((id) => getComponentById(id)).filter(Boolean);
                    const groupView = groupComponents.filter((component) => component.action ? component && value[component.id] === true : isPermissionEnabled(value, component.id)).length;
                    const isOpen = openGroups[group.id];

                    return (
                        <div key={group.id} className="overflow-hidden rounded-lg border border-slate-200">
                            <button
                                type="button"
                                onClick={() => toggleGroupOpen(group.id)}
                                className="flex w-full items-center justify-between gap-3 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                            >
                                <div>
                                    <p className="text-sm font-medium text-slate-900">{group.label}</p>
                                    <p className="text-xs text-slate-500">{groupView}/{groupComponents.length} selected</p>
                                </div>
                                <span className="text-xs text-slate-400">{isOpen ? 'Hide' : 'Show'}</span>
                            </button>

                            {isOpen ? (
                                <div className={`border-t border-slate-100 bg-slate-50/70 p-3 ${compact ? 'space-y-2' : 'space-y-3'}`}>
                                    <div className="flex flex-wrap gap-2">
                                        <button type="button" onClick={() => setMany(group.componentIds, 'view')} className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100">View group</button>
                                        <button type="button" onClick={() => setMany(group.componentIds, 'edit')} className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100">Edit group</button>
                                        <button type="button" onClick={() => setMany(group.componentIds, 'none')} className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100">None in group</button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2">
                                        {groupComponents.map((component) => {
                                            const viewOn = component.action ? false : isPermissionEnabled(value, component.id);
                                            const editOn = canEditDashboardArea(value, component.id);
                                            return (
                                                <div key={component.id} className="rounded-md bg-white px-2 py-1.5 ring-1 ring-slate-200">
                                                    <p className="truncate text-xs font-medium text-slate-800">{component.icon} {component.label}</p>
                                                    {component.description ? (
                                                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{component.description}</p>
                                                    ) : null}
                                                    <div className="mt-1.5 flex items-center gap-3">
                                                        {component.action ? null : (
                                                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                                                                <input type="checkbox" checked={viewOn} onChange={(event) => setView(component.id, event.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                                                                View
                                                            </label>
                                                        )}
                                                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                                                            <input type="checkbox" checked={editOn} onChange={(event) => setEdit(component, event.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                                                            Edit
                                                        </label>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
