

"use client";

import { useState, useTransition, useMemo, useEffect, useRef, useCallback } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Landmark as LandmarkIcon,
  Loader2,
  MapIcon,
  Route,
  Search,
  Car,
  Footprints,
  PlusCircle,
  XCircle,
  Navigation,
  Bike as MotorcycleIcon,
  Trash2,
  Download,
  Upload,
  ArrowRightLeft,
  AlertTriangle,
  Bike,
  CaseSensitive,
  LocateFixed,
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  RouteIcon,
  Building2,
  PanelTopOpen,
  Smartphone,
  Maximize,
  Minimize,
  FastForward,
  Pause,
  Eye,
  EyeOff,
  Crosshair,
  RefreshCw,
  Printer,
  ArrowUp,
  ArrowDown,
  Wand2,
  PanelLeftClose,
} from "lucide-react";
import polyline from 'polyline-encoded';
import { getRouteAndLandmarks, reverseGeocode, optimizeRoute, geocodeCity } from "@/app/actions";
import type { RouteData, Point, Step, Leg, LocationSearchResult, Landmark } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import dynamic from 'next/dynamic';
import { cn } from "@/lib/utils";
import { useTranslations, useLocale } from 'next-intl';
import LanguageSwitcher from "@/components/language-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import LocationSearchInput from "@/components/location-search-input";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import FontSizeSwitcher from "@/components/font-size-switcher";
import { Progress } from "@/components/ui/progress";
import { getManeuverIcon } from "@/lib/maneuver-icons";
import { haversineDistance, findClosestPointOnPolyline } from "@/lib/geo";
import type { LucideIcon } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { Inter } from 'next/font/google';

const inter = Inter({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});


const GeoMap = dynamic(() => import('@/components/geo-map'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-muted flex items-center justify-center"><Loader2 className="animate-spin" /></div>
});

const getFormSchema = (t: (key: string) => string) => z.object({
  stops: z.array(z.object({ value: z.string().min(2, t('minCharsError')) })),
  units: z.enum(["km", "miles"]),
  vehicle: z.enum(["driving", "bike", "foot", "motorcycle"]),
});

const defaultFormValues = {
  stops: [{ value: "" }, { value: "" }],
  units: "km" as const,
  vehicle: "driving" as const,
};

const FormAndResultsContent = ({ form, fields, remove, insert, swap, move, handleOptimize, handleImportGPX, handleClear, fileInputRef, result, selectedRoute, setSelectedRoute, hoveredRoute, setHoveredRoute, getDistance, formatDuration, handleStartNavigation, handleExportGPX, handlePrint, allSteps, getStepInfo, isPending, routeError, onSubmit, isMobileView, setIsMobileView, handleDeleteLandmark, handleAddLandmarkFromSearch, isPanelOpen, setIsPanelOpen }: any) => {
  const t = useTranslations('GeoDistanceFinderPage');
  
  return (
    <div className="flex flex-col h-full" id="form-panel">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MapIcon className="w-8 h-8 text-primary" />
            <div>
              <CardTitle className="font-headline text-2xl">
                {t('title')}
              </CardTitle>
              <CardDescription>
                {t('description')}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-1">
             <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => setIsPanelOpen(false)}>
                    <PanelLeftClose />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Close Panel</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => setIsMobileView(!isMobileView)}>
                    <Smartphone />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{isMobileView ? "Desktop View" : "Mobile View"}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <FontSizeSwitcher />
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
      </CardHeader>
      <ScrollArea className="flex-grow">
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={onSubmit}
              className="space-y-6"
            >
               <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".gpx"
                onChange={handleImportGPX}
              />
              <div className="space-y-2">
                {fields.map((field: any, index: number) => {
                  let label = t('stopLabel', {number: index + 1});
                  if (index === 0) label = t('startLabel');
                  else if (index === fields.length - 1) label = t('destinationLabel');
                  
                  const isIntermediateStop = index > 0 && index < fields.length - 1;

                  return (
                    <div key={field.id} className="space-y-2">
                      <FormField
                        control={form.control}
                        name={`stops.${index}.value`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{label}</FormLabel>
                            <div className="flex items-center gap-2">
                              <LocationSearchInput
                                value={field.value}
                                onValueChange={field.onChange}
                                placeholder={index === 0 ? t('startPlaceholder') : t('stopPlaceholder')}
                              />
                              <div className="flex items-center">
                                {isIntermediateStop && (
                                  <>
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button variant="ghost" size="icon" type="button" onClick={() => move(index, index - 1)} disabled={index === 1}>
                                            <ArrowUp className="w-4 h-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent><p>{t('moveStopUp')}</p></TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button variant="ghost" size="icon" type="button" onClick={() => move(index, index + 1)} disabled={index === fields.length - 2}>
                                            <ArrowDown className="w-4 h-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent><p>{t('moveStopDown')}</p></TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                    <Button variant="ghost" size="icon" type="button" onClick={() => remove(index)}>
                                      <XCircle className="text-destructive w-4 h-4" />
                                    </Button>
                                  </>
                                )}
                                {index === 0 && (
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button variant="ghost" size="icon" type="button" onClick={() => (window as any).handleUseMyLocation()}>
                                          <LocateFixed className="text-muted-foreground" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>{t('myLocationButton')}</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                )}
                                {(index === fields.length - 1 && index !== 0) && <div className="w-10" />}
                              </div>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )
                })}
                 <div className="flex justify-center py-1 gap-2">
                    <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" onClick={() => swap(0, fields.length - 1)} className="bg-background hover:bg-muted rounded-full border">
                            <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t('invertRouteButton')}</p>
                        </TooltipContent>
                    </Tooltip>
                    </TooltipProvider>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" onClick={handleOptimize} className="bg-background hover:bg-muted rounded-full border" disabled={fields.length < 3}>
                              <Wand2 className="w-4 h-4 text-muted-foreground" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t('optimizeRouteButton')}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                </div>
              </div>
              
              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => insert(fields.length - 1, { value: "" })}
                >
                  <PlusCircle className="mr-2" />
                  {t('addStopButton')}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="vehicle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('vehicleLabel')}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a vehicle" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="driving"><div className="flex items-center gap-2"><Car /> {t('carOption')}</div></SelectItem>
                          <SelectItem value="motorcycle"><div className="flex items-center gap-2"><MotorcycleIcon /> {t('motorcycleOption')}</div></SelectItem>
                          <SelectItem value="bike"><div className="flex items-center gap-2"><Bike /> {t('bikeOption')}</div></SelectItem>
                          <SelectItem value="foot"><div className="flex items-center gap-2"><Footprints /> {t('walkingOption')}</div></SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="units"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>{t('unitsLabel')}</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex items-center space-x-4 pt-2"
                        >
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <RadioGroupItem value="km" />
                            </FormControl>
                            <FormLabel className="font-normal">
                              {t('kmOption')}
                            </FormLabel>
                          </FormItem>
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <RadioGroupItem value="miles" />
                            </FormControl>
                            <FormLabel className="font-normal">{t('miOption')}</FormLabel>
                          </FormItem>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-2 pt-4">
                  <div className="grid grid-cols-2 gap-2">
                       <Button
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                      >
                          <Upload className="mr-2"/>
                          {t('exportGpxButton').replace('Export', 'Import')}
                      </Button>
                      <Button
                          type="button"
                          variant="outline"
                          onClick={handleClear}
                      >
                          <Trash2 className="mr-2"/>
                          {t('clearButton')}
                      </Button>
                  </div>
                   <Button
                      type="submit"
                      disabled={isPending}
                      className="bg-accent hover:bg-accent/90 w-full"
                  >
                      {isPending ? (
                      <Loader2 className="animate-spin" />
                      ) : (
                      <Search />
                      )}
                      {isPending ? t('calculatingButton') : t('calculateButton')}
                  </Button>
              </div>
            </form>
          </Form>
            {isPending && (
                <div className="mt-8 space-y-6">
                    <Separator />
                     <div className="flex items-center justify-center p-8">
                        <Loader2 className="animate-spin text-primary" size={32} />
                    </div>
                </div>
            )}

            {routeError && !isPending && (
              <div className="mt-8">
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>{t('routeCalculationError')}</AlertTitle>
                  <AlertDescription>
                    {routeError}
                  </AlertDescription>
                </Alert>
              </div>
            )}

            {result && !isPending && (
              <div className="mt-8 space-y-6">
                <Separator />
                <div>
                  <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
                     <h3 className="text-xl font-semibold mb-2">{t('resultsTitle')}</h3>
                     {(result.routes.length > 0 || result.landmarks.length > 0) && (
                       <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" onClick={handlePrint}>
                              <Printer /> {t('printButton')}
                          </Button>
                          <Button variant="outline" size="sm" onClick={handleExportGPX} disabled={result.routes.length === 0}>
                              <Download /> {t('exportGpxButton')}
                          </Button>
                          <Button variant="default" size="sm" onClick={handleStartNavigation} className="bg-primary hover:bg-primary/90" disabled={result.routes.length === 0}>
                            <Navigation /> {t('startNavigationButton')}
                          </Button>
                       </div>
                     )}
                  </div>
                 
                  <Accordion type="single" collapsible defaultValue="route-0" className="w-full">
                     {result.routes.map((route: any, index: number) => {
                      const isSelected = selectedRoute === index;
                      const isHovered = hoveredRoute === index;

                      return (
                          <div 
                              key={index}
                              onMouseEnter={() => setHoveredRoute(index)}
                              onMouseLeave={() => setHoveredRoute(null)}
                              onClick={() => setSelectedRoute(index)}
                              className={cn("rounded-lg border transition-all mb-2", {
                                "border-primary ring-2 ring-primary": isSelected,
                                "border-accent": isHovered && !isSelected,
                              })}
                          >
                          <AccordionItem value={`route-${index}`} className="border-b-0">
                          <AccordionTrigger className="p-4 hover:no-underline">
                              <div className="flex items-center gap-4">
                                  <RouteIcon className="text-primary"/>
                                  <div>
                                      <p className="font-semibold text-left">
                                      {index === 0 ? t('fastestRouteLabel') : t('alternativeRouteLabel', { index })}
                                      </p>
                                      <p className="text-sm text-muted-foreground text-left">
                                      {getDistance(route.distance)} &bull; {formatDuration(route.duration)}
                                      </p>
                                  </div>
                              </div>
                          </AccordionTrigger>
                          <AccordionContent className="p-4 pt-0">
                               <Tabs defaultValue="directions">
                                  <TabsList className="grid w-full grid-cols-2">
                                      <TabsTrigger value="directions"><Route /> {t('directionsTab')}</TabsTrigger>
                                      <TabsTrigger value="landmarks"><Building2 /> {t('landmarksTab')}</TabsTrigger>
                                  </TabsList>
                                  <TabsContent value="landmarks">
                                      <ScrollArea className="h-64">
                                        <div id="landmarks-list" className="p-2 space-y-2">
                                           <div className="flex gap-2 items-center">
                                              <LocationSearchInput
                                                value={''}
                                                onValueChange={() => {}}
                                                onSelect={handleAddLandmarkFromSearch}
                                                placeholder={t('addLandmarkPlaceholder')}
                                              />
                                           </div>
                                          {result.landmarks && result.landmarks.length > 0 ? (
                                              <div className="space-y-4 pt-4">
                                              {result.landmarks.map((landmark: any, landmarkIndex: number) => (
                                                  <div key={landmarkIndex} className="group relative p-2 rounded-md hover:bg-muted">
                                                    <p className="font-semibold pr-8">{landmark.name}</p>
                                                    <p className="text-sm text-muted-foreground">{landmark.description}</p>
                                                    <TooltipProvider>
                                                      <Tooltip>
                                                        <TooltipTrigger asChild>
                                                          <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="absolute top-1/2 right-1 -translate-y-1/2 h-7 w-7 opacity-0 group-hover:opacity-100"
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              handleDeleteLandmark(landmarkIndex);
                                                            }}
                                                          >
                                                            <Trash2 className="w-4 h-4 text-destructive" />
                                                          </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                          <p>{t('deleteLandmarkTooltip')}</p>
                                                        </TooltipContent>
                                                      </Tooltip>
                                                    </TooltipProvider>
                                                  </div>
                                              ))}
                                              </div>
                                          ) : (
                                              <p className="text-center text-muted-foreground pt-8">{t('noLandmarks')}</p>
                                          )}
                                        </div>
                                      </ScrollArea>
                                  </TabsContent>
                                  <TabsContent value="directions">
                                    <ScrollArea className="h-64">
                                        {route.legs.length > 0 ? (
                                            <div className="space-y-2 pt-4">
                                                {allSteps.filter((step: Step) => step.legIndex === index).map((step: any) => {
                                                    const { Icon, distance, instruction } = getStepInfo(step);
                                                    return (
                                                        <div key={step.id} className="flex items-start gap-3 p-2 rounded-md hover:bg-muted">
                                                            {Icon && <Icon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />}
                                                            <div className="flex-grow">
                                                                <p className="font-medium">{instruction}</p>
                                                                <p className="text-sm text-muted-foreground">{distance}</p>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        ) : (
                                            <p className="text-center text-muted-foreground pt-8">{t('noDirections')}</p>
                                        )}
                                    </ScrollArea>
                                  </TabsContent>
                              </Tabs>
                          </AccordionContent>
                          </AccordionItem>
                          </div>
                      )
                      })}
                     {result.routes.length === 0 && (
                       <Tabs defaultValue="landmarks" className="pt-4">
                          <TabsList className="grid w-full grid-cols-1">
                              <TabsTrigger value="landmarks"><Building2 /> {t('landmarksTab')}</TabsTrigger>
                          </TabsList>
                          <TabsContent value="landmarks">
                            <ScrollArea className="h-64">
                              <div id="landmarks-list" className="p-2 space-y-2">
                                <div className="flex gap-2 items-center">
                                    <LocationSearchInput
                                      value={''}
                                      onValueChange={() => {}}
                                      onSelect={handleAddLandmarkFromSearch}
                                      placeholder={t('addLandmarkPlaceholder')}
                                    />
                                </div>
                                {result.landmarks && result.landmarks.length > 0 ? (
                                <div className="space-y-4 pt-4">
                                  {result.landmarks.map((landmark: any, landmarkIndex: number) => (
                                      <div key={landmarkIndex} className="group relative p-2 rounded-md hover:bg-muted">
                                        <p className="font-semibold pr-8">{landmark.name}</p>
                                        <p className="text-sm text-muted-foreground">{landmark.description}</p>
                                        <TooltipProvider>
                                          <Tooltip>
                                            <TooltipTrigger asChild>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="absolute top-1/2 right-1 -translate-y-1/2 h-7 w-7 opacity-0 group-hover:opacity-100"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleDeleteLandmark(landmarkIndex);
                                                }}
                                              >
                                                <Trash2 className="w-4 h-4 text-destructive" />
                                              </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                              <p>{t('deleteLandmarkTooltip')}</p>
                                            </TooltipContent>
                                          </Tooltip>
                                        </TooltipProvider>
                                      </div>
                                  ))}
                                </div>
                                ) : (
                                  <p className="text-center text-muted-foreground pt-8">{t('noLandmarks')}</p>
                                )}
                              </div>
                            </ScrollArea>
                          </TabsContent>
                       </Tabs>
                     )}
                  </Accordion>
                </div>
              </div>
            )}
        </CardContent>
      </ScrollArea>
      <CardFooter className="flex-col items-start gap-2 pt-6">
        <p className="text-xs text-muted-foreground">{t('footer')}</p>
        <p className="text-xs text-muted-foreground">
          {t('footerBy')}
        </p>
      </CardFooter>
    </div>
  );
}

export default function GeoDistanceFinderPage() {
  const t = useTranslations('GeoDistanceFinderPage');
  const locale = useLocale();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<RouteData | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [hoveredRoute, setHoveredRoute] = useState<number | null>(null);
  
  const [navigationMode, setNavigationMode] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [distanceToNextManeuver, setDistanceToNextManeuver] = useState<number | null>(null);

  const [isMobileView, setIsMobileView] = useState(false);
  const [showControls, setShowControls] = useState(true);

  const [userLocation, setUserLocation] = useState<Point | null>(null);
  const userLocationWatcher = useRef<number | null>(null);
  
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef<any>(null);

  const [isRecalculating, setIsRecalculating] = useState(false);
  const [followUser, setFollowUser] = useState(true);
  
  const [landmarkCoords, setLandmarkCoords] = useState<Point | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(true);


  const formSchema = getFormSchema(t);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const { fields, append, remove, insert, swap, move } = useFieldArray({
    control: form.control,
    name: "stops",
  });
  
  const watchedStops = form.watch('stops');

  const onSubmit = form.handleSubmit(async (values) => {
    if (values.stops.length < 2) {
      form.setError("stops", { type: "manual", message: t('minStopsError') });
      return;
    }
    setRouteError(null);
    setResult(null);
    startTransition(async () => {
      const response = await getRouteAndLandmarks(values, locale);
      if (response.error) {
        setRouteError(response.error);
        toast({
          variant: "destructive",
          title: t('errorTitle'),
          description: response.error,
        });
      } else if (response.data) {
        setResult(prevResult => {
          const existingLandmarks = prevResult?.landmarks || [];
          const newLandmarks = response.data?.landmarks || [];
          
          const combinedLandmarks = [...existingLandmarks];
          const existingLandmarkNames = new Set(existingLandmarks.map(lm => lm.name));
          
          newLandmarks.forEach(lm => {
            if (!existingLandmarkNames.has(lm.name)) {
              combinedLandmarks.push(lm);
            }
          });

          return {
            ...response.data,
            landmarks: combinedLandmarks
          };
        });
        setSelectedRoute(0); // Reset to fastest route
      }
    });
  });

  const handleOptimize = async () => {
    const currentStops = form.getValues('stops');
    if (currentStops.length < 3) return; // Optimization needs at least 3 points

    startTransition(async () => {
      const response = await optimizeRoute(currentStops.map(s => s.value));
      if (response.error) {
        toast({
          variant: "destructive",
          title: t('routeOptimizationError'),
          description: response.error,
        });
      } else if (response.data) {
        form.setValue('stops', response.data.map(name => ({ value: name })), { shouldValidate: true });
        toast({
          title: t('routeOptimizedToast'),
          description: t('routeOrderUpdatedToast'),
        });
        await onSubmit(); // Recalculate route with optimized order
      }
    });
  };

  const handleDeleteLandmark = (index: number) => {
    setResult(currentResult => {
      if (!currentResult) return null;
      const newLandmarks = currentResult.landmarks.filter((_, i) => i !== index);
      return {
        ...currentResult,
        landmarks: newLandmarks,
      };
    });
  };
  
  const handleRecalculateRoute = useCallback(async (startLocation: Point) => {
    setIsRecalculating(true);
    try {
        const currentValues = form.getValues();
        const remainingStops = currentValues.stops.slice(1);

        const startPointName = await reverseGeocode(startLocation);
        if (startPointName.error) {
          throw new Error(startPointName.error);
        }

        const newStops = [{ value: startPointName.name! }, ...remainingStops];

        const response = await getRouteAndLandmarks({
            stops: newStops,
            units: currentValues.units,
            vehicle: currentValues.vehicle,
        }, locale);

        if (response.error) {
            throw new Error(response.error);
        }

        if (response.data) {
            setResult(response.data);
            form.reset({ ...currentValues, stops: newStops });
            setSelectedRoute(0);
            setCurrentStepIndex(0); // Reset navigation to the start of the new route
        }
    } catch (error) {
        console.error("Recalculation failed:", error);
        toast({
            variant: "destructive",
            title: t('routeCalculationError'),
            description: error instanceof Error ? error.message : String(error),
        });
    } finally {
        setIsRecalculating(false);
    }
  }, [form, locale, toast, t]);


  useEffect(() => {
    if (navigationMode && userLocation && result) {
      const routePolyline = polyline.decode(result.routes[selectedRoute].geometry).map(p => ({ lat: p[0], lng: p[1] }));
      const { distance } = findClosestPointOnPolyline(userLocation, routePolyline);

      const REROUTE_THRESHOLD = 50; // meters
      if (distance > REROUTE_THRESHOLD && !isRecalculating) {
        toast({ title: "Rerouting...", description: "You've strayed from the path." });
        handleRecalculateRoute(userLocation);
      }
    }
  }, [userLocation, navigationMode, result, selectedRoute, isRecalculating, handleRecalculateRoute, toast]);

  const handleUseMyLocation = async (indexToUpdate: number) => {
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude, longitude } = position.coords;
      const { name, error } = await reverseGeocode({ lat: latitude, lng: longitude });

      if (error) {
        toast({ variant: "destructive", title: t('errorTitle'), description: t('reverseGeocodeErrorToast') });
        return;
      }
      
      const currentStops = form.getValues('stops');
      currentStops[indexToUpdate].value = name || `${latitude}, ${longitude}`;
      form.setValue('stops', currentStops, { shouldValidate: true });

      toast({
        title: t('locationAddedToast'),
        description: t('stopSetToast', { number: indexToUpdate + 1, name: name || '' }),
      });
      
    }, () => {
       toast({
        variant: "destructive",
        title: t('errorTitle'),
        description: t('geolocationErrorToast'),
      });
    });
  };

  useEffect(() => {
    (window as any).handleUseMyLocation = () => handleUseMyLocation(0);
    return () => {
      delete (window as any).handleUseMyLocation;
    }
  }, []);

  const handleMapClick = async (coords: Point) => {
     if (isPending || navigationMode) return;

     const { name, error } = await reverseGeocode(coords);
      if (error) {
        toast({ variant: "destructive", title: t('errorTitle'), description: t('reverseGeocodeErrorToast') });
        return;
      }
      
      const currentStops = form.getValues('stops');
      // Find first empty stop or add a new one
      const emptyIndex = currentStops.findIndex(s => !s.value);
      if (emptyIndex !== -1) {
         currentStops[emptyIndex].value = name || `${coords.lat}, ${coords.lng}`;
         form.setValue('stops', currentStops, { shouldValidate: true });
         toast({ title: t('locationAddedToast'), description: t('stopSetToast', { number: emptyIndex + 1, name: name || '' }) });
      } else {
         append({ value: name || `${coords.lat}, ${coords.lng}`});
         toast({ title: t('locationAddedToast'), description: t('newStopToast', { name: name || '' }) });
      }
  };

   useEffect(() => {
    if (!landmarkCoords) return;

    const processLandmark = async () => {
        const { name: initialName, error } = await reverseGeocode(landmarkCoords);
        if (error) {
            toast({ variant: 'destructive', title: t('reverseGeocodeErrorToast') });
            setLandmarkCoords(null);
            return;
        }

        const landmarkName = prompt(
            t('landmarkPrompt'),
            initialName || ''
        );

        if (landmarkName) {
            const newLandmark: Landmark = {
                name: landmarkName,
                description: t('userAddedLandmarkDescription'),
                lat: landmarkCoords.lat,
                lng: landmarkCoords.lng,
            };

            setResult(currentResult => {
              const newLandmarks = [...(currentResult?.landmarks || []), newLandmark];
              if (!currentResult) {
                return {
                  waypoints: [],
                  routes: [],
                  landmarks: newLandmarks,
                };
              }
              return {
                ...currentResult,
                landmarks: newLandmarks,
              };
            });

            toast({ title: t('landmarkAddedTitle'), description: landmarkName });
        }
        setLandmarkCoords(null); 
    };

    processLandmark();

}, [landmarkCoords, t, toast]);

const handleAddLandmarkFromSearch = async (locationName: string) => {
    try {
      const coords = await geocodeCity(locationName);
      if (coords.error) {
        toast({ variant: "destructive", title: t('errorTitle'), description: coords.error });
        return;
      }

      const newLandmark: Landmark = {
        name: locationName,
        description: t('userAddedLandmarkDescription'),
        lat: coords.lat,
        lng: coords.lng,
      };

      setResult(currentResult => {
        const newLandmarks = [...(currentResult?.landmarks || []), newLandmark];
        return {
          ...(currentResult || { waypoints: [], routes: [] }),
          landmarks: newLandmarks,
        };
      });

      toast({ title: t('landmarkAddedTitle'), description: locationName });
    } catch (error) {
      toast({ variant: "destructive", title: t('errorTitle'), description: (error as Error).message });
    }
  };


  const allSteps = useMemo(() => {
    if (!result) return [];
    return result.routes.flatMap((route, routeIndex) =>
      route.legs.flatMap((leg, legIndex) =>
        leg.steps.map((step, stepIndex) => ({
          ...step,
          legIndex: routeIndex,
          id: `route-${routeIndex}-leg-${legIndex}-step-${stepIndex}`,
        }))
      )
    );
  }, [result]);
  
  const navigationSteps = useMemo(() => {
      if (!result || !navigationMode) return [];
      const stepsWithMetadata = result.routes[selectedRoute].legs.flatMap(leg => leg.steps).map((step, index) => ({...step, globalIndex: index}));
      
      // Pre-calculate polyline points for each step
      return stepsWithMetadata.map(step => ({
          ...step,
          points: polyline.decode(step.geometry).map(p => ({ lat: p[0], lng: p[1] }))
      }));
  }, [result, navigationMode, selectedRoute]);

  const units = form.watch("units");

  const getDistance = useCallback((meters: number) => {
    if (units === "miles") {
      const miles = meters / 1609.34;
      return `${miles.toFixed(1)} ${t('miOption')}`;
    }
    const km = meters / 1000;
    return `${km.toFixed(1)} ${t('kmOption')}`;
  }, [units, t]);
  
  const getSmallDistance = useCallback((meters: number) => {
      if (units === 'miles') {
          const feet = meters * 3.28084;
          if (feet < 500) {
              return `${Math.round(feet / 10) * 10} ${t('feetUnit')}`;
          }
          return `${(feet/5280).toFixed(1)} ${t('miOption')}`;
      }
      if (meters < 1000) {
          return `${Math.round(meters / 10) * 10} ${t('metersUnit')}`;
      }
      return `${(meters / 1000).toFixed(1)} ${t('kmOption')}`;

  }, [units, t]);

  const formatDuration = useCallback((seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    let result = "";
    if (h > 0) result += `${h}h `;
    if (m > 0) result += `${m}m`;
    return result.trim();
  }, []);

  const getStepInfo = useCallback((step: Step) => {
    const Icon = getManeuverIcon(step.maneuver);
    const distance = getDistance(step.distance);
    const instruction = step.maneuver.instruction;
    return { Icon, distance, instruction };
  }, [getDistance]);

  const handleStartNavigation = () => {
    if (!result) return;
    setNavigationMode(true);
    setCurrentStepIndex(0);
    
    // Start watching user location
    if (navigator.geolocation) {
      userLocationWatcher.current = navigator.geolocation.watchPosition(
        (position) => {
          setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        (error) => {
          toast({ variant: 'destructive', title: t('geolocationErrorToast') });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  };

  const handleExitNavigation = useCallback(() => {
    setNavigationMode(false);
    if (userLocationWatcher.current) {
      navigator.geolocation.clearWatch(userLocationWatcher.current);
      userLocationWatcher.current = null;
    }
    stopSimulation();
    setUserLocation(null);
    setFollowUser(true);
    setDistanceToNextManeuver(null);
    if (wakeLockSentinelRef.current) {
        wakeLockSentinelRef.current.release()
            .then(() => {
                setIsWakeLockActive(false);
                wakeLockSentinelRef.current = null;
            });
    }
  }, []);

  const handleToggleWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
        toast({ variant: 'destructive', title: t('wakeLockNotSupportedToast') });
        return;
    }

    if (wakeLockSentinelRef.current) {
        await wakeLockSentinelRef.current.release();
        wakeLockSentinelRef.current = null;
        setIsWakeLockActive(false);
        toast({ title: t('wakeLockReleasedToastTitle'), description: t('wakeLockReleasedToastDescription') });
    } else {
        try {
            wakeLockSentinelRef.current = await navigator.wakeLock.request('screen');
            setIsWakeLockActive(true);
            toast({ title: t('wakeLockAcquiredToastTitle'), description: t('wakeLockAcquiredToastDescription') });
            
            wakeLockSentinelRef.current.addEventListener('release', () => {
              setIsWakeLockActive(false);
              wakeLockSentinelRef.current = null;
            });

        } catch (err: any) {
            toast({ variant: 'destructive', title: t('wakeLockErrorToast'), description: err.message });
        }
    }
  }, [toast, t]);

  const handleClear = () => {
    form.reset(defaultFormValues);
    setResult(null);
    setRouteError(null);
  };

  const handlePrint = () => {
      window.print();
  };

  const handleExportGPX = () => {
    if (!result || result.routes.length === 0) return;
    
    const selectedRouteData = result.routes[selectedRoute];
    
    const points = selectedRouteData.legs.flatMap(leg =>
        polyline.decode(leg.steps[0].geometry).map(p => ({lat: p[0], lon: p[1]}))
    );

    let gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="GeoDistanceFinder" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>Route</name>
  </metadata>
  <trk>
    <name>Exported Route</name>
    <trkseg>
`;

    selectedRouteData.legs.forEach(leg => {
      leg.steps.forEach(step => {
        const stepPoints = polyline.decode(step.geometry);
        stepPoints.forEach(p => {
          gpx += `      <trkpt lat="${p[0]}" lon="${p[1]}"></trkpt>\n`;
        });
      });
    });

    gpx += `    </trkseg>
  </trk>
</gpx>`;
    
    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'route.gpx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
  };

  const handleImportGPX = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const gpxContent = e.target?.result;
        if (typeof gpxContent !== 'string') return;
        
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(gpxContent, "text/xml");
        
        const trkpts = xmlDoc.getElementsByTagName('trkpt');
        if (trkpts.length < 2) {
            toast({ variant: 'destructive', title: "GPX Error", description: "GPX file must contain at least 2 track points." });
            return;
        }

        try {
            const startCoords = { lat: parseFloat(trkpts[0].getAttribute('lat')!), lng: parseFloat(trkpts[0].getAttribute('lon')!) };
            const endCoords = { lat: parseFloat(trkpts[trkpts.length - 1].getAttribute('lat')!), lng: parseFloat(trkpts[trkpts.length - 1].getAttribute('lon')!) };
            
            const [startLoc, endLoc] = await Promise.all([reverseGeocode(startCoords), reverseGeocode(endCoords)]);

            if (startLoc.error || endLoc.error) {
                throw new Error("Could not reverse geocode GPX points.");
            }

            form.reset({
                ...form.getValues(),
                stops: [
                    { value: startLoc.name! },
                    { value: endLoc.name! }
                ]
            });

            toast({ title: "GPX Imported", description: "Route start and end points have been set."});

        } catch (error) {
            toast({ variant: 'destructive', title: "GPX Import Failed", description: error instanceof Error ? error.message : "Could not read start/end points." });
        }
    };
    reader.readAsText(file);
    if(fileInputRef.current) fileInputRef.current.value = "";
  };
  
  const simulationState = useRef<{
    intervalId: NodeJS.Timeout | null;
    pointIndex: number;
    isPaused: boolean;
    prevDistToTarget: number;
  }>({
    intervalId: null,
    pointIndex: 0,
    isPaused: false,
    prevDistToTarget: Infinity,
  });

  const handleSimulateRoute = useCallback(() => {
    if (!result) return;
    
    const sim = simulationState.current;

    if (sim.intervalId && !sim.isPaused) {
        sim.isPaused = true;
        return;
    }
    if (sim.intervalId && sim.isPaused) {
        sim.isPaused = false;
        return;
    }

    sim.pointIndex = 0;
    sim.isPaused = false;
    sim.prevDistToTarget = Infinity;
    setCurrentStepIndex(0);
    
    const allRoutePoints = navigationSteps.flatMap(step => step.points);
    if (allRoutePoints.length === 0) return;

    const pointIndexToStepIndex: number[] = [];
    navigationSteps.forEach((step, stepIndex) => {
      for (let i = 0; i < step.points.length; i++) {
        pointIndexToStepIndex.push(stepIndex);
      }
    });

    const moveNext = () => {
        if (sim.isPaused || !allRoutePoints.length) return;

        const currentLocation = allRoutePoints[sim.pointIndex];
        setUserLocation(currentLocation);

        const currentPointGlobalStepIndex = pointIndexToStepIndex[sim.pointIndex];
        if (currentPointGlobalStepIndex !== currentStepIndex) {
            setCurrentStepIndex(currentPointGlobalStepIndex);
        }
        
        const nextStep = navigationSteps[currentStepIndex + 1];
        const targetManeuverPoint = nextStep 
            ? { lat: nextStep.maneuver.location[1], lng: nextStep.maneuver.location[0] }
            : allRoutePoints[allRoutePoints.length - 1]; // Last point if no next step

        setDistanceToNextManeuver(haversineDistance(currentLocation, targetManeuverPoint));
        
        sim.pointIndex++;
        if (sim.pointIndex >= allRoutePoints.length) {
            if (sim.intervalId) clearInterval(sim.intervalId);
            sim.intervalId = null;
            handleExitNavigation();
        }
    };

    sim.intervalId = setInterval(moveNext, 100); // Faster update
  }, [result, navigationSteps, currentStepIndex, handleExitNavigation]);


  const handlePauseSimulation = useCallback(() => {
      const sim = simulationState.current;
      sim.isPaused = !sim.isPaused;
  }, []);

  const stopSimulation = useCallback(() => {
      const sim = simulationState.current;
      if (sim.intervalId) {
          clearInterval(sim.intervalId);
      }
      simulationState.current = { intervalId: null, pointIndex: 0, isPaused: false, prevDistToTarget: Infinity };
      setDistanceToNextManeuver(null);
  }, []);


  useEffect(() => {
    return () => {
        stopSimulation();
        if (userLocationWatcher.current) {
          navigator.geolocation.clearWatch(userLocationWatcher.current);
        }
    };
  }, [stopSimulation]);


  const nextStep = () => setCurrentStepIndex(prev => Math.min(prev + 1, navigationSteps.length - 1));
  const prevStep = () => setCurrentStepIndex(prev => Math.max(prev - 1, 0));

  const currentStep = navigationSteps[currentStepIndex];
  
  if (navigationMode) {
    if (!result || !currentStep) return null; // Should not happen

    const totalDistance = result.routes[selectedRoute].distance;
    const distanceTraveledInCurrentLeg = navigationSteps
        .slice(0, currentStepIndex)
        .reduce((acc, step) => acc + step.distance, 0);

    const remainingDistanceInCurrentLeg = result.routes[selectedRoute].legs
      .reduce((acc, leg) => acc + leg.distance, 0) - distanceTraveledInCurrentLeg;

    const progress = (distanceTraveledInCurrentLeg / totalDistance) * 100;
    
    let userBearing = 0;
    if (userLocation && (window as any).lastUserLocation) {
        const p1 = (window as any).lastUserLocation;
        const p2 = userLocation;
        const angle = Math.atan2(p2.lng - p1.lng, p2.lat - p1.lat);
        userBearing = angle * (180 / Math.PI);
    }
    (window as any).lastUserLocation = userLocation;

    const ManeuverIcon: LucideIcon | null = currentStep ? getManeuverIcon(currentStep.maneuver) : null;
    
    const navPanel = (
       <Card className={cn("w-full max-w-sm pointer-events-auto", !showControls && "hidden")}>
          <CardHeader className="p-4">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-base">{t('navigationModeTitle')}</CardTitle>
                  <CardDescription className="text-xs">{t('navigationModeDescription')}</CardDescription>
                </div>
                {isRecalculating && <Loader2 className="animate-spin text-primary" />}
              </div>
          </CardHeader>
          <CardContent className="space-y-2 p-4">
              
                <div className="bg-muted p-3 rounded-lg">
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex-shrink-0">
                          {ManeuverIcon && <ManeuverIcon className="w-8 h-8 text-primary" />}
                      </div>
                      <div className="flex-grow">
                        <p className="text-xs text-muted-foreground -mt-1">{t('upNext')}</p>
                        <p className="text-md font-bold leading-tight">{currentStep.maneuver.instruction}</p>
                      </div>
                      <p className="text-xl font-bold">{getSmallDistance(distanceToNextManeuver ?? currentStep.distance)}</p>
                    </div>
                </div>
              
              <div className="flex items-center gap-2">
                  <Progress value={progress} className="h-1.5 flex-grow" />
                  <div className="text-right">
                      <p className="font-semibold text-sm">{getDistance(remainingDistanceInCurrentLeg)}</p>
                      <p className="text-xs text-muted-foreground">{t('remainingDistance')}</p>
                  </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">{t('stepProgress', { current: currentStepIndex + 1, total: navigationSteps.length})}</p>
          </CardContent>
          <CardFooter className="flex-col gap-2 p-4">
               <div className="grid grid-cols-2 gap-2 w-full">
                  <Button size="sm" variant="outline" onClick={prevStep} disabled={currentStepIndex === 0}>
                      <ChevronLeft /> {t('prevButton')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={nextStep} disabled={currentStepIndex >= navigationSteps.length - 1}>
                       {t('nextButton')} <ChevronRight />
                  </Button>
               </div>
                <div className="grid grid-cols-2 gap-2 w-full pt-2 border-t">
                 <Button variant="outline" size="sm" onClick={simulationState.current.intervalId ? handlePauseSimulation : handleSimulateRoute}>
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? <Pause /> : <Play />}
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? t('pauseSimulationButton') : t('simulateRouteButton')}
                  </Button>
                  <Button variant="destructive" size="sm" onClick={handleExitNavigation}>
                      <X /> {t('exitNavigationButton')}
                  </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 w-full pt-2 border-t">
                 <Button variant="outline" size="sm" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
                   <Maximize /> {t('fullscreenButton')}
                 </Button>
                  <TooltipProvider>
                     <Tooltip>
                         <TooltipTrigger asChild>
                             <Button variant="outline" size="sm" onClick={handleToggleWakeLock}>
                                 {isWakeLockActive ? <EyeOff /> : <Eye />}
                             </Button>
                         </TooltipTrigger>
                         <TooltipContent>
                             <p>{isWakeLockActive ? t('wakeLockReleaseTooltip') : t('wakeLockAcquireTooltip')}</p>
                         </TooltipContent>
                     </Tooltip>
                 </TooltipProvider>
             </div>
          </CardFooter>
      </Card>
    );

    return (
      <div className="w-screen h-screen relative">
          <GeoMap
              routes={result.routes}
              selectedRoute={selectedRoute}
              currentStepId={`route-${selectedRoute}-leg-0-step-${currentStepIndex}`}
              userLocation={userLocation}
              followUser={followUser}
              onMapInteraction={() => setFollowUser(false)}
              userBearing={userBearing}
          />
           <div className="absolute top-4 left-4 z-[1001] flex flex-col gap-2">
            <Button size="icon" onClick={() => setShowControls(s => !s)} className="bg-background/80 backdrop-blur-sm pointer-events-auto">
                {showControls ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          
           <div className={cn(
              "absolute top-0 right-0 h-full p-4 flex items-center z-[1000] pointer-events-none transition-transform duration-300",
               !showControls && "translate-x-[110%]",
               isMobileView && "left-0 top-auto bottom-0 w-full p-2 items-end",
               isMobileView && !showControls && "translate-x-0 translate-y-[110%]",
            )}>
              {navPanel}
          </div>

           <div className="absolute top-4 right-4 z-[1001] flex flex-col gap-2">
                {!followUser && (
                    <Button size="icon" onClick={() => setFollowUser(true)} className="bg-background/80 backdrop-blur-sm pointer-events-auto">
                        <Crosshair />
                    </Button>
                )}
                 {isRecalculating && (
                    <div className="bg-background/80 backdrop-blur-sm p-2 rounded-full">
                        <Loader2 className="animate-spin text-primary" />
                    </div>
                 )}
            </div>
      </div>
    );
  }

  return (
    <main className={cn(
      "h-screen w-screen grid transition-all duration-300 print:block",
      isMobileView ? "grid-rows-[auto_1fr]" : (isPanelOpen ? "grid-cols-[30rem_1fr]" : "grid-cols-[1fr]")
    )}>
      {isPanelOpen && (
        <div className={cn(
          "bg-card text-card-foreground flex flex-col h-full print:hidden",
          isMobileView ? "overflow-y-auto max-h-[50vh]" : "max-h-screen"
        )}>
          <FormAndResultsContent
            form={form}
            fields={fields}
            remove={remove}
            insert={insert}
            swap={swap}
            move={move}
            handleOptimize={handleOptimize}
            handleImportGPX={handleImportGPX}
            handleClear={handleClear}
            fileInputRef={fileInputRef}
            result={result}
            selectedRoute={selectedRoute}
            setSelectedRoute={setSelectedRoute}
            hoveredRoute={hoveredRoute}
            setHoveredRoute={setHoveredRoute}
            getDistance={getDistance}
            formatDuration={formatDuration}
            handleStartNavigation={handleStartNavigation}
            handleExportGPX={handleExportGPX}
            handlePrint={handlePrint}
            allSteps={allSteps}
            getStepInfo={getStepInfo}
            isPending={isPending}
            routeError={routeError}
            onSubmit={onSubmit}
            isMobileView={isMobileView}
            setIsMobileView={setIsMobileView}
            handleDeleteLandmark={handleDeleteLandmark}
            handleAddLandmarkFromSearch={handleAddLandmarkFromSearch}
            isPanelOpen={isPanelOpen}
            setIsPanelOpen={setIsPanelOpen}
          />
        </div>
      )}
      
      <div id="map-container" className={cn(
        "h-full w-full",
        isMobileView && "h-full"
      )}>
        <GeoMap
          waypoints={result?.waypoints}
          stops={watchedStops}
          routes={result?.routes}
          selectedRoute={selectedRoute}
          hoveredRoute={hoveredRoute}
          onMapClick={handleMapClick}
          onLandmarkAdd={setLandmarkCoords}
          landmarks={result?.landmarks}
          isPanelOpen={isPanelOpen}
          setIsPanelOpen={setIsPanelOpen}
        />
      </div>
    </main>
  );
}


    
