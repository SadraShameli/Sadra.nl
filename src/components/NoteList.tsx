export function NoteList({ notes }: { readonly notes: readonly string[] }) {
    if (notes.length === 0) return null;
    if (notes.length === 1) return <span>{notes[0]}</span>;
    return (
        <ul className="m-0 list-disc space-y-1 pl-4">
            {notes.map((note, index) => (
                <li key={index}>{note}</li>
            ))}
        </ul>
    );
}
