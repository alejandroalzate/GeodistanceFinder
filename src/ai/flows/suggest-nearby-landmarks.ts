'use server';

/**
 * @fileOverview A flow that suggests nearby points of interest (POI) based on selected cities.
 *
 * - suggestNearbyLandmarks - A function that suggests nearby points of interest (POI) based on selected cities.
 * - SuggestNearbyLandmarksInput - The input type for the suggestNearbyLandmarks function.
 * - SuggestNearbyLandmarksOutput - The return type for the suggestNearbyLandmarks function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestNearbyLandmarksInputSchema = z.object({
  city1: z.string().describe('The name of the first city.'),
  city2: z.string().describe('The name of the second city.'),
});

export type SuggestNearbyLandmarksInput = z.infer<
  typeof SuggestNearbyLandmarksInputSchema
>;

const SuggestNearbyLandmarksOutputSchema = z.object({
  pointsOfInterest: z
    .array(z.string())
    .describe('An array of nearby points of interest.'),
});

export type SuggestNearbyLandmarksOutput = z.infer<
  typeof SuggestNearbyLandmarksOutputSchema
>;

export async function suggestNearbyLandmarks(
  input: SuggestNearbyLandmarksInput
): Promise<SuggestNearbyLandmarksOutput> {
  return suggestNearbyLandmarksFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestNearbyLandmarksPrompt',
  input: {schema: SuggestNearbyLandmarksInputSchema},
  output: {schema: SuggestNearbyLandmarksOutputSchema},
  prompt: `You are a travel assistant. A user is traveling between two cities and wants to discover potential travel destinations or stops along the route.

  Suggest points of interest (POI) near these cities that the user might want to visit.

  City 1: {{{city1}}}
  City 2: {{{city2}}}}

  Respond with a list of interesting places to visit between these cities.`,
});

const suggestNearbyLandmarksFlow = ai.defineFlow(
  {
    name: 'suggestNearbyLandmarksFlow',
    inputSchema: SuggestNearbyLandmarksInputSchema,
    outputSchema: SuggestNearbyLandmarksOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
