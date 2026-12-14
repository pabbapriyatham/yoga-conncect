import { useEffect, useId, useState, type ReactNode } from "react";
import { MapPin, Search } from "lucide-react";
import { api } from "../api";

type Suggestion = { key: string; label: string; category: string; aliases?: string[] };
export type TopicSuggestion = Suggestion & { filter: "style_id" | "service_id"; id: number };

function normalize(value: string) {
    return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
}

function SuggestionInput<T extends Suggestion>({ label, value, placeholder, icon, options, onChange, onSelect }: {
    label: string; value: string; placeholder: string; icon: ReactNode; options: T[];
    onChange: (value: string) => void; onSelect: (option: T) => void;
}) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const term = normalize(value);
    const matches = options.filter(option => [option.label, ...(option.aliases ?? [])].some(name => normalize(name).includes(term))).slice(0, 7);
    const expanded = open && matches.length > 0;
    const listId = `${id}-suggestions`;

    function select(option: T) {
        onSelect(option);
        setOpen(false);
        setActive(-1);
    }

    return <div className="search-suggestions">
        <label htmlFor={id}>{label}</label>
        <div className="search-field">{icon}
            <input id={id} role="combobox" autoComplete="off" aria-autocomplete="list"
                aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
                aria-activedescendant={expanded && matches[active] ? `${listId}-${active}` : undefined}
                value={value} placeholder={placeholder}
                onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1); }}
                onChange={event => { onChange(event.target.value); setOpen(true); setActive(-1); }}
                onKeyDown={event => {
                    if (event.key === "Escape" && open) {
                        event.preventDefault();
                        setOpen(false);
                        setActive(-1);
                    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
                        event.preventDefault();
                        setOpen(true);
                        const next = event.key === "ArrowDown" ? (active + 1) % matches.length : active > 0 ? active - 1 : matches.length - 1;
                        setActive(next);
                        requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" }));
                    } else if (event.key === "Enter" && expanded && matches[active]) {
                        event.preventDefault();
                        select(matches[active]);
                    }
                }} />
        </div>
        {expanded && <ul className="search-suggestion-list" id={listId} role="listbox" aria-label={label}>
            {matches.map((option, index) => <li key={option.key} role="option" id={`${listId}-${index}`}
                aria-selected={index === active} onMouseDown={event => event.preventDefault()} onClick={() => select(option)}>
                <span>{option.label}</span><small>{option.category}</small>
            </li>)}
        </ul>}
    </div>;
}

export function HomeSearch({ query, city, setQuery, setCity, onSearch }: {
    query: string; city: string; setQuery: (value: string) => void; setCity: (value: string) => void;
    onSearch: (topic?: TopicSuggestion) => void;
}) {
    const [topics, setTopics] = useState<TopicSuggestion[]>([]);
    const [cities, setCities] = useState<Suggestion[]>([]);
    const [selection, setSelection] = useState<TopicSuggestion>();
    useEffect(() => {
        const controller = new AbortController();
        let retry: number | undefined;
        async function load(attempt = 1) {
            const [styles, services, locations] = await Promise.allSettled([
                api<{ data: { id: number; style_name: string }[] }>("/api/catalog/yoga-styles", { signal: controller.signal }),
                api<{ data: { id: number; service_name: string }[] }>("/api/catalog/services", { signal: controller.signal }),
                api<{ data: { name: string; aliases: string[] }[] }>("/api/catalog/locations", { signal: controller.signal }),
            ]);
            if (controller.signal.aborted) return;
            setTopics([
                ...(styles.status === "fulfilled" ? styles.value.data.map(({ id, style_name }): TopicSuggestion => ({
                    key: `style-${id}`, label: style_name, category: "Yoga style", filter: "style_id", id,
                })) : []),
                ...(services.status === "fulfilled" ? services.value.data.map(({ id, service_name }): TopicSuggestion => ({
                    key: `service-${id}`, label: service_name, category: "Service", filter: "service_id", id,
                })) : []),
            ]);
            if (locations.status === "fulfilled") {
                setCities(locations.value.data.map(({ name, aliases }) => ({
                    key: name, label: name, aliases, category: "Karnataka, India",
                })));
            }
            if (attempt < 3 && [styles, services, locations].some(result => result.status === "rejected")) {
                retry = window.setTimeout(() => void load(attempt + 1), 1500);
            }
        }
        void load();
        return () => { controller.abort(); window.clearTimeout(retry); };
    }, []);

    return <form className="search-card" onSubmit={event => {
        event.preventDefault();
        const exactTopic = topics.find(topic => normalize(topic.label) === normalize(query));
        onSearch(selection ?? exactTopic);
    }}>
        <SuggestionInput label="What are you looking for?" value={query} placeholder="Hatha, Vinyasa, meditation…"
            icon={<Search aria-hidden="true" />} options={topics}
            onChange={value => { setSelection(undefined); setQuery(value); }}
            onSelect={topic => { setSelection(topic); setQuery(topic.label); }} />
        <SuggestionInput label="Where?" value={city} placeholder="City in Karnataka"
            icon={<MapPin aria-hidden="true" />} options={cities} onChange={setCity} onSelect={place => setCity(place.label)} />
        <button className="search-btn" type="submit"><Search aria-hidden="true" /> Search</button>
    </form>;
}
