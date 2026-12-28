import type { ReactNode } from 'react';

interface StubProperties {
    readonly children?: ReactNode;
    readonly className?: string;
}

const elements = {
    div: ({ children, className }: StubProperties) => (
        <div className={className}>{children}</div>
    ),
    span: ({ children, className }: StubProperties) => (
        <span className={className}>{children}</span>
    ),
};

export const motionStub = {
    AnimatePresence: ({ children }: StubProperties) => children,
    LazyMotion: ({ children }: StubProperties) => children,
    m: elements,
    motion: elements,
};
