import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as deviceTypeApi from '../../api/deviceTypeApi';
import LoadingLogo from '@/components/LoadingLogo';
import ErrorAlert from '@/components/ErrorAlert';

const DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'ENUM'];

function formatApiError(err) {
    if (!err) return 'Request failed';
    if (err.message && err.message !== 'Validation error') return err.message;

    const fieldErrors = err.errors?.fieldErrors;
    const formErrors = err.errors?.formErrors;

    const pieces = [];
    if (Array.isArray(formErrors) && formErrors.length) pieces.push(...formErrors);
    if (fieldErrors && typeof fieldErrors === 'object') {
        for (const [field, messages] of Object.entries(fieldErrors)) {
            if (Array.isArray(messages) && messages.length) {
                pieces.push(`${field}: ${messages.join(', ')}`);
            }
        }
    }

    return pieces.length ? pieces.join(' | ') : (err.message || 'Request failed');
}

export default function DeviceTypesPage() {
    const { t, i18n } = useTranslation();

    function formatDate(value) {
        if (!value) return '-';
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return String(value);
        const l = i18n.language === 'rw' ? 'rw-RW' : 'en-US';
        return d.toLocaleDateString(l, { year: 'numeric', month: 'short', day: 'numeric' });
    }
    const [types, setTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    const [selectedTypeId, setSelectedTypeId] = useState('');
    const selectedType = useMemo(() => types.find((t) => t.id === selectedTypeId) || null, [types, selectedTypeId]);

    const [isEditingType, setIsEditingType] = useState(false);
    const [editTypeName, setEditTypeName] = useState('');
    const [editTypeDescription, setEditTypeDescription] = useState('');

    const [editingFieldId, setEditingFieldId] = useState('');
    const [editFieldLabel, setEditFieldLabel] = useState('');
    const [editFieldRequired, setEditFieldRequired] = useState(false);
    const [editFieldUnique, setEditFieldUnique] = useState(false);
    const [editFieldOptions, setEditFieldOptions] = useState('');
    const [editFieldSortOrder, setEditFieldSortOrder] = useState(0);

    const [fieldKey, setFieldKey] = useState('');
    const [fieldLabel, setFieldLabel] = useState('');
    const [fieldType, setFieldType] = useState('STRING');
    const [fieldRequired, setFieldRequired] = useState(false);
    const [fieldUnique, setFieldUnique] = useState(false);
    const [fieldOptions, setFieldOptions] = useState('');

    // Multiple fields state
    const [fieldsToAdd, setFieldsToAdd] = useState([]);
    const [isSavingFields, setIsSavingFields] = useState(false);

    const refresh = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await deviceTypeApi.listDeviceTypes();
            const nextTypes = res.data || [];
            setTypes(nextTypes);

            if (nextTypes.length > 0) {
                setSelectedTypeId((prev) => prev || nextTypes[0].id);
            }
        } catch (err) {
            setError(err.message || t('admin.deviceTypes.failedLoad', 'Failed to load device types'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    useEffect(() => {
        // Reset type editing state when selection changes.
        setIsEditingType(false);
        setEditingFieldId('');

        if (selectedType) {
            setEditTypeName(selectedType.name || '');
            setEditTypeDescription(selectedType.description || '');
        }
    }, [selectedType]);

    async function onCreateType(e) {
        e.preventDefault();
        setError(null);
        try {
            await deviceTypeApi.createDeviceType({ name, description: description || undefined });
            setName('');
            setDescription('');
            await refresh();
        } catch (err) {
            setError(err.message || t('admin.deviceTypes.failedCreate', 'Failed to create device type'));
        }
    }

    function addFieldToList(e) {
        e.preventDefault();
        setError(null);

        const keyTrimmed = fieldKey.trim();
        const labelTrimmed = fieldLabel.trim();

        const isValidKey = /^[a-z][a-z0-9_]*$/.test(keyTrimmed);
        if (!isValidKey) {
            setError(t('admin.deviceTypes.keyError', 'Key must be snake_case: start with a lowercase letter, then lowercase letters/numbers/underscores only.'));
            return;
        }

        const options = fieldType === 'ENUM'
            ? fieldOptions.split(',').map((s) => s.trim()).filter(Boolean)
            : undefined;

        if (fieldType === 'ENUM' && (!options || options.length === 0)) {
            setError(t('admin.deviceTypes.enumError', 'ENUM fields must include at least one option.'));
            return;
        }

        // Check for duplicate keys
        if (fieldsToAdd.some((f) => f.key === keyTrimmed)) {
            setError(t('admin.deviceTypes.duplicateKeyError', 'A field with this key already exists in the list.'));
            return;
        }

        setFieldsToAdd([
            ...fieldsToAdd,
            {
                id: Math.random().toString(36).substr(2, 9),
                key: keyTrimmed,
                label: labelTrimmed,
                dataType: fieldType,
                required: fieldRequired,
                isUnique: fieldUnique,
                options
            }
        ]);

        setFieldKey('');
        setFieldLabel('');
        setFieldType('STRING');
        setFieldRequired(false);
        setFieldUnique(false);
        setFieldOptions('');
    }

    function removeFieldFromList(id) {
        setFieldsToAdd(fieldsToAdd.filter((f) => f.id !== id));
    }

    async function onSaveAllFields(e) {
        e.preventDefault();
        if (!selectedTypeId || fieldsToAdd.length === 0) return;

        setError(null);
        setIsSavingFields(true);

        try {
            for (const field of fieldsToAdd) {
                await deviceTypeApi.addDeviceField(selectedTypeId, {
                    key: field.key,
                    label: field.label,
                    dataType: field.dataType,
                    required: field.required,
                    isUnique: field.isUnique,
                    options: field.options
                });
            }

            setFieldsToAdd([]);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        } finally {
            setIsSavingFields(false);
        }
    }

    async function onAddField(e) {
        e.preventDefault();
        if (!selectedTypeId) return;

        setError(null);
        try {
            const keyTrimmed = fieldKey.trim();
            const labelTrimmed = fieldLabel.trim();

            const isValidKey = /^[a-z][a-z0-9_]*$/.test(keyTrimmed);
            if (!isValidKey) {
                setError(t('admin.deviceTypes.keyError', 'Key must be snake_case: start with a lowercase letter, then lowercase letters/numbers/underscores only.'));
                return;
            }

            const options = fieldType === 'ENUM'
                ? fieldOptions.split(',').map((s) => s.trim()).filter(Boolean)
                : undefined;

            if (fieldType === 'ENUM' && (!options || options.length === 0)) {
                setError(t('admin.deviceTypes.enumError', 'ENUM fields must include at least one option.'));
                return;
            }

            await deviceTypeApi.addDeviceField(selectedTypeId, {
                key: keyTrimmed,
                label: labelTrimmed,
                dataType: fieldType,
                required: fieldRequired,
                isUnique: fieldUnique,
                options
            });

            setFieldKey('');
            setFieldLabel('');
            setFieldType('STRING');
            setFieldRequired(false);
            setFieldUnique(false);
            setFieldOptions('');
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        }
    }

    async function onUpdateSelectedType(e) {
        e.preventDefault();
        if (!selectedTypeId) return;

        setError(null);
        try {
            await deviceTypeApi.updateDeviceType(selectedTypeId, {
                name: editTypeName,
                description: editTypeDescription || undefined
            });
            setIsEditingType(false);
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        }
    }

    async function onDeleteSelectedType() {
        if (!selectedTypeId) return;

        const ok = window.confirm(t('admin.deviceTypes.deleteConfirm', 'Delete this device type? This will hide it from the system.'));
        if (!ok) return;

        setError(null);
        try {
            await deviceTypeApi.deleteDeviceType(selectedTypeId);
            setSelectedTypeId('');
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        }
    }

    function beginEditField(field) {
        setError(null);
        setEditingFieldId(field.id);
        setEditFieldLabel(field.label || '');
        setEditFieldRequired(Boolean(field.required));
        setEditFieldUnique(Boolean(field.isUnique));
        setEditFieldSortOrder(typeof field.sortOrder === 'number' ? field.sortOrder : 0);
        setEditFieldOptions(Array.isArray(field.options) ? field.options.join(', ') : '');
    }

    function cancelEditField() {
        setEditingFieldId('');
        setEditFieldLabel('');
        setEditFieldRequired(false);
        setEditFieldUnique(false);
        setEditFieldOptions('');
        setEditFieldSortOrder(0);
    }

    async function saveEditField(field) {
        if (!selectedTypeId) return;

        setError(null);
        try {
            const payload = {
                label: editFieldLabel.trim(),
                required: editFieldRequired,
                isUnique: editFieldUnique,
                sortOrder: Number.isFinite(Number(editFieldSortOrder)) ? Number(editFieldSortOrder) : 0
            };

            if (field.dataType === 'ENUM') {
                const options = editFieldOptions
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                payload.options = options;
            }

            await deviceTypeApi.updateDeviceField(selectedTypeId, field.id, payload);
            cancelEditField();
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        }
    }

    async function onDeleteField(field) {
        if (!selectedTypeId) return;
        const ok = window.confirm(t('admin.deviceTypes.deleteFieldConfirm', 'Delete field "{{label}}" ({{key}})?', { label: field.label, key: field.key }));
        if (!ok) return;

        setError(null);
        try {
            await deviceTypeApi.deleteDeviceField(selectedTypeId, field.id);
            if (editingFieldId === field.id) cancelEditField();
            await refresh();
        } catch (err) {
            setError(formatApiError(err));
        }
    }

    if (loading) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <LoadingLogo />
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">{t('admin.deviceTypes.title', 'Device Types Management')}</h1>
                        <p className="mt-1 text-sm text-gray-500">
                            {t('admin.deviceTypes.subtitle', 'Create and manage device types and their custom fields')}
                        </p>
                    </div>
                </div>

                {error && (
                    <ErrorAlert className="mb-6" message={error} onRetry={refresh} />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Create Device Type Card */}
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                <svg className="h-5 w-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                {t('admin.deviceTypes.createTitle', 'Create Device Type')}
                            </h2>
                        </div>
                        <div className="p-6">
                            <form className="space-y-5" onSubmit={onCreateType}>
                                <div>
                                    <label htmlFor="typeName" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('admin.deviceTypes.typeName', 'Type Name')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="typeName"
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                        placeholder="e.g., Smartphone, Laptop, Tablet"
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="typeDescription" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('admin.deviceTypes.typeDescription', 'Description')} <span className="text-gray-400 text-xs font-normal">({t('common.optional', 'Optional')})</span>
                                    </label>
                                    <textarea
                                        id="typeDescription"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                        placeholder="Describe this device type"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                                >
                                    {t('admin.deviceTypes.createBtn', 'Create Device Type')}
                                </button>
                            </form>
                        </div>
                    </div>

                    {/* Add Field to Device Type Card */}
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                <svg className="h-5 w-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                                {t('admin.deviceTypes.addCustomField', 'Add Custom Field')}
                            </h2>
                        </div>
                        <div className="p-6">
                            <div className="mb-5">
                                <label htmlFor="deviceTypeSelect" className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('admin.deviceTypes.deviceType', 'Device Type')} <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="deviceTypeSelect"
                                    value={selectedTypeId}
                                    onChange={(e) => setSelectedTypeId(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors bg-white"
                                >
                                    {types.map((t) => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                </select>

                                {selectedType && (
                                    <div className="mt-3 text-xs text-gray-500">
                                        <div>
                                            {t('admin.deviceTypes.typeId', 'Type ID (foreign key)')}:{' '}
                                            <code className="bg-white px-2 py-0.5 rounded border border-gray-200">{selectedType.id}</code>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {selectedType && (
                                <div className="mb-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-gray-900">{t('admin.deviceTypes.selectedType', 'Selected type')}</p>
                                            <p className="text-xs text-gray-500">{t('admin.deviceTypes.editTypeDesc', 'Edit or delete the selected device type')}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setIsEditingType((v) => !v)}
                                                className="px-3 py-1.5 rounded-md text-sm font-medium border border-gray-300 bg-white hover:bg-gray-100"
                                            >
                                                {isEditingType ? t('admin.deviceTypes.cancel', 'Cancel') : t('admin.deviceTypes.edit', 'Edit')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={onDeleteSelectedType}
                                                className="px-3 py-1.5 rounded-md text-sm font-medium border border-red-300 bg-white text-red-700 hover:bg-red-50"
                                            >
                                                {t('admin.deviceTypes.delete', 'Delete')}
                                            </button>
                                        </div>
                                    </div>

                                    {isEditingType && (
                                        <form className="mt-4 space-y-3" onSubmit={onUpdateSelectedType}>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">{t('admin.deviceTypes.typeName', 'Name')}</label>
                                                <input
                                                    type="text"
                                                    value={editTypeName}
                                                    onChange={(e) => setEditTypeName(e.target.value)}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">{t('admin.deviceTypes.typeDescription', 'Description')}</label>
                                                <textarea
                                                    rows={2}
                                                    value={editTypeDescription}
                                                    onChange={(e) => setEditTypeDescription(e.target.value)}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                                />
                                            </div>
                                            <button
                                                type="submit"
                                                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
                                            >
                                                {t('admin.deviceTypes.saveChanges', 'Save Changes')}
                                            </button>
                                        </form>
                                    )}
                                </div>
                            )}

                            <form className="space-y-5" onSubmit={addFieldToList}>
                                <div>
                                    <label htmlFor="fieldKey" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('admin.deviceTypes.fieldKey', 'Field Key')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="fieldKey"
                                        type="text"
                                        value={fieldKey}
                                        onChange={(e) => setFieldKey(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                        placeholder="e.g., screen_size, processor, ram"
                                        pattern="^[a-z][a-z0-9_]*$"
                                        title="snake_case only: start with a lowercase letter, then lowercase letters/numbers/underscores"
                                        required
                                    />
                                    <p className="mt-1 text-xs text-gray-500">{t('admin.deviceTypes.keyHelp', 'Must be snake_case (e.g., screen_size)')}</p>
                                </div>

                                <div>
                                    <label htmlFor="fieldLabel" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('admin.deviceTypes.fieldLabel', 'Field Label')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="fieldLabel"
                                        type="text"
                                        value={fieldLabel}
                                        onChange={(e) => setFieldLabel(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                        placeholder="e.g., Screen Size, Processor, RAM"
                                        required
                                    />
                                </div>

                                <div>
                                    <label htmlFor="fieldType" className="block text-sm font-medium text-gray-700 mb-1">
                                        {t('admin.deviceTypes.dataType', 'Data Type')} <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        id="fieldType"
                                        value={fieldType}
                                        onChange={(e) => setFieldType(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors bg-white"
                                    >
                                        {DATA_TYPES.map((t) => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </div>

                                {fieldType === 'ENUM' && (
                                    <div>
                                        <label htmlFor="fieldOptions" className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('admin.deviceTypes.options', 'Options')} <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            id="fieldOptions"
                                            type="text"
                                            value={fieldOptions}
                                            onChange={(e) => setFieldOptions(e.target.value)}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                            placeholder="Apple, Samsung, Google"
                                        />
                                        <p className="mt-1 text-xs text-gray-500">{t('admin.deviceTypes.commaSeparated', 'Comma-separated values')}</p>
                                    </div>
                                )}

                                <div className="flex flex-wrap gap-4">
                                    <div className="flex items-center">
                                        <input
                                            id="fieldRequired"
                                            type="checkbox"
                                            checked={fieldRequired}
                                            onChange={(e) => setFieldRequired(e.target.checked)}
                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                        />
                                        <label htmlFor="fieldRequired" className="ml-2 block text-sm text-gray-700">
                                            {t('admin.deviceTypes.requiredField', 'Required field')}
                                        </label>
                                    </div>
                                    <div className="flex items-center">
                                        <input
                                            id="fieldUnique"
                                            type="checkbox"
                                            checked={fieldUnique}
                                            onChange={(e) => setFieldUnique(e.target.checked)}
                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                        />
                                        <label htmlFor="fieldUnique" className="ml-2 block text-sm text-gray-700">
                                            {t('admin.deviceTypes.uniqueField', 'Unique field')}
                                        </label>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!selectedTypeId}
                                    className={`w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white transition-colors ${!selectedTypeId
                                        ? 'bg-gray-400 cursor-not-allowed'
                                        : 'bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500'
                                        }`}
                                >
                                    <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                    {t('admin.deviceTypes.addField', 'Add Field to List')}
                                </button>
                            </form>

                            {/* Pending Fields List */}
                            {fieldsToAdd.length > 0 && (
                                <div className="mt-6 pt-6 border-t border-gray-200">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                                            <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                            </svg>
                                            Fields to Add ({fieldsToAdd.length})
                                        </h3>
                                    </div>
                                    <div className="space-y-3">
                                        {fieldsToAdd.map((field) => (
                                            <div key={field.id} className="bg-blue-50 rounded-lg border border-blue-200 p-4 flex items-start justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <code className="text-xs font-mono bg-white px-2 py-1 rounded border border-blue-200">{field.key}</code>
                                                        <span className="text-xs font-medium text-gray-600">{field.label}</span>
                                                        {field.required && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                                                                {t('admin.deviceTypes.required', 'Required')}
                                                            </span>
                                                        )}
                                                        {field.isUnique && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                                {t('admin.deviceTypes.unique', 'Unique')}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-white text-gray-700 border border-blue-200">
                                                            {field.dataType}
                                                        </span>
                                                        {field.dataType === 'ENUM' && field.options && (
                                                            <span className="text-xs text-gray-600">
                                                                {field.options.join(', ')}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeFieldFromList(field.id)}
                                                    className="ml-3 px-3 py-1.5 rounded-md text-sm font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50"
                                                >
                                                    {t('admin.deviceTypes.remove', 'Remove')}
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    <form onSubmit={onSaveAllFields} className="mt-4 pt-4 border-t border-blue-200 flex gap-3">
                                        <button
                                            type="submit"
                                            disabled={isSavingFields}
                                            className={`flex-1 flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white transition-colors ${isSavingFields
                                                ? 'bg-gray-400 cursor-not-allowed'
                                                : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
                                                }`}
                                        >
                                            {isSavingFields ? (
                                                <>
                                                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                    </svg>
                                                    {t('admin.deviceTypes.savingFields', 'Saving...')}
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    {t('admin.deviceTypes.saveAllFields', 'Save All Fields')}
                                                </>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFieldsToAdd([])}
                                            className="py-2.5 px-4 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                                        >
                                            {t('admin.deviceTypes.clearList', 'Clear')}
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Fields List Card */}
                {selectedType && (
                    <div className="mt-6 bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                    <svg className="h-5 w-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                    {t('admin.deviceTypes.fieldsFor', 'Fields for')} {selectedType.name}
                                </h2>
                                <span className="text-sm text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
                                    {t('common.count_fields', '{{count}} fields', { count: selectedType.fields?.length || 0 })}
                                </span>
                            </div>
                        </div>
                        <div className="p-6">
                            {!selectedType.fields || selectedType.fields.length === 0 ? (
                                <div className="text-center py-8">
                                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                    <p className="mt-2 text-sm text-gray-500">{t('admin.deviceTypes.noFields', 'No fields added yet')}</p>
                                    <p className="text-xs text-gray-400">{t('admin.deviceTypes.addFieldsAbove', 'Add custom fields using the form above')}</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {selectedType.fields.map((field) => (
                                        <div key={field.id} className="bg-gray-50 rounded-lg border border-gray-200 p-4">
                                            <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <code className="text-xs font-mono bg-white px-2 py-1 rounded border border-gray-200">
                                                            {field.key}
                                                        </code>
                                                        <span className="text-[11px] text-gray-500">
                                                            {t('admin.deviceTypes.id', 'ID')}:{' '}
                                                            <code className="bg-white px-2 py-0.5 rounded border border-gray-200">{field.id}</code>
                                                        </span>
                                                        {field.required && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                                                                {t('admin.deviceTypes.required', 'Required')}
                                                            </span>
                                                        )}
                                                        {field.isUnique && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                                {t('admin.deviceTypes.unique', 'Unique')}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {editingFieldId === field.id ? (
                                                        <div className="space-y-3">
                                                            <div>
                                                                <label className="block text-xs font-medium text-gray-700 mb-1">{t('admin.deviceTypes.fieldLabel', 'Label')}</label>
                                                                <input
                                                                    type="text"
                                                                    value={editFieldLabel}
                                                                    onChange={(e) => setEditFieldLabel(e.target.value)}
                                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                                                    required
                                                                />
                                                            </div>

                                                            <div className="flex items-center justify-between gap-3">
                                                                <div className="flex items-center gap-3">
                                                                    <label className="flex items-center gap-2 text-sm text-gray-700">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={editFieldRequired}
                                                                            onChange={(e) => setEditFieldRequired(e.target.checked)}
                                                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                                        />
                                                                        {t('admin.deviceTypes.required', 'Required')}
                                                                    </label>
                                                                    <label className="flex items-center gap-2 text-sm text-gray-700">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={editFieldUnique}
                                                                            onChange={(e) => setEditFieldUnique(e.target.checked)}
                                                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                                        />
                                                                        {t('admin.deviceTypes.unique', 'Unique')}
                                                                    </label>
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs text-gray-600">Sort</span>
                                                                    <input
                                                                        type="number"
                                                                        value={editFieldSortOrder}
                                                                        onChange={(e) => setEditFieldSortOrder(Number(e.target.value))}
                                                                        className="w-24 px-2 py-1 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                                    />
                                                                </div>
                                                            </div>

                                                            {field.dataType === 'ENUM' && (
                                                                <div>
                                                                    <label className="block text-xs font-medium text-gray-700 mb-1">{t('admin.deviceTypes.options', 'Options')}</label>
                                                                    <input
                                                                        type="text"
                                                                        value={editFieldOptions}
                                                                        onChange={(e) => setEditFieldOptions(e.target.value)}
                                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                                                                        placeholder="Apple, Samsung, Google"
                                                                    />
                                                                    <p className="mt-1 text-xs text-gray-500">{t('admin.deviceTypes.commaSeparated', 'Comma-separated values')}</p>
                                                                </div>
                                                            )}

                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => saveEditField(field)}
                                                                    className="flex-1 py-2 px-3 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
                                                                >
                                                                    {t('admin.deviceTypes.save', 'Save')}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={cancelEditField}
                                                                    className="flex-1 py-2 px-3 rounded-lg text-sm font-medium border border-gray-300 bg-white hover:bg-gray-100"
                                                                >
                                                                    {t('admin.deviceTypes.cancel', 'Cancel')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <p className="font-medium text-gray-900">{field.label}</p>
                                                    )}
                                                    <div className="mt-2 flex items-center gap-2">
                                                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${field.dataType === 'STRING' ? 'bg-blue-100 text-blue-800' :
                                                            field.dataType === 'NUMBER' ? 'bg-green-100 text-green-800' :
                                                                field.dataType === 'BOOLEAN' ? 'bg-purple-100 text-purple-800' :
                                                                    field.dataType === 'DATE' ? 'bg-orange-100 text-orange-800' :
                                                                        'bg-gray-100 text-gray-800'
                                                            }`}>
                                                            {field.dataType}
                                                        </span>
                                                    </div>
                                                    {field.dataType === 'ENUM' && field.options && field.options.length > 0 && (
                                                        <div className="mt-2">
                                                            <p className="text-xs text-gray-500 mb-1">{t('admin.deviceTypes.options', 'Options')}:</p>
                                                            <div className="flex flex-wrap gap-1">
                                                                {field.options.map((opt, idx) => (
                                                                    <span key={idx} className="text-xs bg-white px-2 py-0.5 rounded border border-gray-200">
                                                                        {opt}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {editingFieldId !== field.id && (
                                                    <div className="ml-3 flex flex-col gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => beginEditField(field)}
                                                            className="px-3 py-1.5 rounded-md text-sm font-medium border border-gray-300 bg-white hover:bg-gray-100"
                                                        >
                                                            {t('admin.deviceTypes.edit', 'Edit')}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => onDeleteField(field)}
                                                            className="px-3 py-1.5 rounded-md text-sm font-medium border border-red-300 bg-white text-red-700 hover:bg-red-50"
                                                        >
                                                            {t('admin.deviceTypes.delete', 'Delete')}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}