export declare const network: {
    timeout: number;
    transformResponse: ((body: string) => unknown)[];
};
export declare function optional<T>(read: () => Promise<T>): Promise<T | null>;
export declare function once<T>(read: () => Promise<T>): () => Promise<T>;
export declare function requireMarket<T>(value: T | null | undefined): T;
