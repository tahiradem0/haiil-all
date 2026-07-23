export declare class LlmChefService {
    private static readonly logger;
    private static ai;
    static generateRecipe(ingredients: any[], macros: any): Promise<{
        title: string;
        description: string;
        instructions: any;
    }>;
    private static buildPrompt;
    private static fallbackRecipe;
}
