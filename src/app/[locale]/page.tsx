
"use client";

import { useState, useTransition, useMemo, useEffect, useRef, useCallback } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Landmark,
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
} from "lucide-react";
import polyline from 'polyline-encoded';
import { getRouteAndLandmarks, reverseGeocode } from "@/app/actions";
import type { RouteData, Point, Step, Leg, LocationSearchResult } from "@/lib/types";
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

const FormAndResultsContent = ({ form, fields, remove, insert, handleSwapStops, handleImportGPX, handleClear, fileInputRef, result, selectedRoute, setSelectedRoute, hoveredRoute, setHoveredRoute, getDistance, formatDuration, handleStartNavigation, handleExportGPX, allSteps, getStepInfo, isPending, routeError, onSubmit, isMobileView, setIsMobileView, showControls, setShowControls }: any) => {
  const t = useTranslations('GeoDistanceFinderPage');
  
  return (
    <div className="flex flex-col h-full">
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
                  
                  const hasMultipleButtons = fields.length > 2 && index !== 0 && index !== fields.length - 1;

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
                              {index === 0 ? (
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
                              ) : hasMultipleButtons ? (
                                <Button variant="ghost" size="icon" type="button" onClick={() => remove(index)}>
                                  <XCircle className="text-destructive" />
                                </Button>
                              ) : <div className="w-10"/>}
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )
                })}
                 <div className="flex justify-center py-1">
                    <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" onClick={handleSwapStops} className="bg-background hover:bg-muted rounded-full border">
                            <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                        <p>{t('invertRouteButton')}</p>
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
                  <div className="flex justify-between items-center mb-4">
                     <h3 className="text-xl font-semibold">{t('resultsTitle')}</h3>
                     <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleExportGPX}>
                            <Download /> {t('exportGpxButton')}
                        </Button>
                        <Button variant="default" size="sm" onClick={handleStartNavigation} className="bg-primary hover:bg-primary/90">
                           <Navigation /> {t('startNavigationButton')}
                        </Button>
                     </div>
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
                                      {result.landmarks && result.landmarks.length > 0 ? (
                                          <div className="space-y-4 pt-4">
                                          {result.landmarks.map((landmark: any, landmarkIndex: number) => (
                                              <div key={landmarkIndex} className="p-2 rounded-md hover:bg-muted">
                                              <p className="font-semibold">{landmark.name}</p>
                                              <p className="text-sm text-muted-foreground">{landmark.description}</p>
                                              </div>
                                          ))}
                                          </div>
                                      ) : (
                                          <p className="text-center text-muted-foreground pt-8">{t('noLandmarks')}</p>
                                      )}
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
                                                            <Icon className="w-5 h-5 mt-1 text-muted-foreground flex-shrink-0" />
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

  const [isMobileView, setIsMobileView] = useState(false);
  const [showControls, setShowControls] = useState(true);

  const [userLocation, setUserLocation] = useState<Point | null>(null);
  const userLocationWatcher = useRef<number | null>(null);
  
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef<any>(null);

  const [isRecalculating, setIsRecalculating] = useState(false);
  const [followUser, setFollowUser] = useState(true);

  const formSchema = getFormSchema(t);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const { fields, append, remove, insert, swap } = useFieldArray({
    control: form.control,
    name: "stops",
  });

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
        setResult(response.data);
        setSelectedRoute(0); // Reset to fastest route
      }
    });
  });
  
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
      return result.routes[selectedRoute].legs.flatMap(leg => leg.steps);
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
          console.error(`Geolocation watch error: ${error.message} (code: ${error.code})`);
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
    setUserLocation(null);
    setFollowUser(true);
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
        toast({ variant: 'destructive', title: t('wakeLockErrorToast'), description: t('wakeLockNotSupportedToast') });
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
              // This can happen if the page visibility changes, for example.
              setIsWakeLockActive(false);
              wakeLockSentinelRef.current = null;
            });

        } catch (err: any) {
            console.error("Wake Lock error:", err.name, err.message);
            toast({ variant: 'destructive', title: t('wakeLockErrorToast'), description: err.message });
        }
    }
  }, [toast, t]);

  const handleClear = () => {
    form.reset(defaultFormValues);
    setResult(null);
    setRouteError(null);
  };

  const handleSwapStops = () => {
    const stops = form.getValues("stops");
    if (stops.length >= 2) {
      swap(0, stops.length - 1);
    }
  };

  const handleExportGPX = () => {
    if (!result) return;
    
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
  
  const simulationState = useRef({
      intervalId: null as NodeJS.Timeout | null,
      stepIndex: 0,
      pointIndex: 0,
      isPaused: false,
  });

  const handleSimulateRoute = useCallback(() => {
    if (!result) return;

    const sim = simulationState.current;
    if (sim.intervalId) { // Already simulating, so pause/resume
        sim.isPaused = !sim.isPaused;
        return;
    }

    sim.stepIndex = 0;
    sim.pointIndex = 0;
    sim.isPaused = false;
    
    const allRoutePoints = navigationSteps.flatMap(step => polyline.decode(step.geometry).map(p => ({ lat: p[0], lng: p[1] })));

    const moveNext = () => {
        if (sim.isPaused) return;

        setUserLocation(allRoutePoints[sim.pointIndex]);

        // Check if user has "reached" the maneuver point of the current step
        const currentStepManeuver: Point = {
          lat: navigationSteps[sim.stepIndex].maneuver.location[1],
          lng: navigationSteps[sim.stepIndex].maneuver.location[0]
        };
        if (haversineDistance(allRoutePoints[sim.pointIndex], currentStepManeuver) < 20) { // 20m threshold
           if(sim.stepIndex < navigationSteps.length -1) {
             sim.stepIndex++;
             setCurrentStepIndex(sim.stepIndex);
           }
        }

        sim.pointIndex++;
        if (sim.pointIndex >= allRoutePoints.length) {
            if (sim.intervalId) clearInterval(sim.intervalId);
            sim.intervalId = null;
        }
    };

    sim.intervalId = setInterval(moveNext, 500); // Move every 0.5s
  }, [result, navigationSteps]);

  const handlePauseSimulation = useCallback(() => {
      const sim = simulationState.current;
      sim.isPaused = !sim.isPaused;
  }, []);

  const stopSimulation = useCallback(() => {
      const sim = simulationState.current;
      if (sim.intervalId) {
          clearInterval(sim.intervalId);
          sim.intervalId = null;
      }
      simulationState.current = { intervalId: null, stepIndex: 0, pointIndex: 0, isPaused: false };
  }, []);


  useEffect(() => {
    // Cleanup simulation on component unmount or exit navigation
    return () => {
        stopSimulation();
    };
  }, [stopSimulation]);


  const nextStep = () => setCurrentStepIndex(prev => Math.min(prev + 1, navigationSteps.length - 1));
  const prevStep = () => setCurrentStepIndex(prev => Math.max(prev - 1, 0));

  const currentStep = navigationSteps[currentStepIndex];
  
  if (navigationMode) {
    if (!result) return null; // Should not happen

    const totalDistance = result.routes[selectedRoute].distance;
    const distanceTraveledInCurrentLeg = navigationSteps
        .slice(0, currentStepIndex)
        .reduce((acc, step) => acc + step.distance, 0);

    const remainingDistanceInCurrentLeg = result.routes[selectedRoute].legs
      .reduce((acc, leg) => acc + leg.distance, 0) - distanceTraveledInCurrentLeg;

    const progress = (distanceTraveledInCurrentLeg / totalDistance) * 100;
    
    let userBearing = 0; // Placeholder for bearing
    if (userLocation && (window as any).lastUserLocation) {
        // Very basic bearing calculation
        const p1 = (window as any).lastUserLocation;
        const p2 = userLocation;
        const angle = Math.atan2(p2.lng - p1.lng, p2.lat - p1.lat);
        userBearing = angle * (180 / Math.PI);
    }
    (window as any).lastUserLocation = userLocation;

    const mobileNavPanel = (
      <div className="absolute bottom-0 left-0 right-0 z-[1000] p-2 bg-background/80 backdrop-blur-sm rounded-t-lg">
        <div className="flex flex-col gap-4 p-4 rounded-lg shadow-xl">
           <div className="flex justify-between items-start">
            <div>
              <p className="text-sm text-muted-foreground">{t('upNext')}</p>
              <p className="text-xl font-bold">{currentStep.maneuver.instruction}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold">{getSmallDistance(currentStep.distance)}</p>
            </div>
           </div>

           <div className="flex items-center gap-4">
              <Progress value={progress} className="h-2" />
              <div className="flex flex-col items-end">
                <p className="text-sm font-semibold whitespace-nowrap">{getDistance(remainingDistanceInCurrentLeg)}</p>
                <p className="text-xs text-muted-foreground">{t('remainingDistance')}</p>
              </div>
           </div>
           
           <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground">{t('stepProgress', { current: currentStepIndex + 1, total: navigationSteps.length})}</p>
            
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" onClick={prevStep} disabled={currentStepIndex === 0}>
                <ChevronLeft />
                <span className="sr-only">{t('prevButton')}</span>
              </Button>
              <Button size="icon" variant="outline" onClick={nextStep} disabled={currentStepIndex === navigationSteps.length - 1}>
                <ChevronRight />
                <span className="sr-only">{t('nextButton')}</span>
              </Button>
               <Button size="icon" variant="ghost" onClick={() => setShowControls(s => !s)}>
                  {showControls ? <EyeOff /> : <Eye />}
                  <span className="sr-only">{showControls ? t('hideControlsButton') : t('showControlsButton')}</span>
               </Button>
            </div>
           </div>

          {showControls && (
             <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t">
                  <Button variant="destructive" onClick={handleExitNavigation}>
                    <X /> {t('exitNavigationButton')}
                  </Button>
                  <Button variant="outline" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
                    <Maximize /> {t('fullscreenButton')}
                  </Button>
                  <Button variant="outline" onClick={simulationState.current.intervalId ? handlePauseSimulation : handleSimulateRoute}>
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? <Pause /> : <Play />}
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? t('pauseSimulationButton') : t('simulateRouteButton')}
                  </Button>
                  <TooltipProvider>
                      <Tooltip>
                          <TooltipTrigger asChild>
                              <Button variant="outline" onClick={handleToggleWakeLock}>
                                  {isWakeLockActive ? <EyeOff /> : <Eye />}
                                  {isWakeLockActive ? t('wakeLockReleaseTooltip') : t('wakeLockAcquireTooltip')}
                              </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                              <p>{isWakeLockActive ? t('wakeLockReleaseTooltip') : t('wakeLockAcquireTooltip')}</p>
                          </TooltipContent>
                      </Tooltip>
                  </TooltipProvider>
             </div>
          )}
        </div>
      </div>
    );
    
    const desktopNavPanel = (
       <Card className="w-full max-w-sm">
          <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>{t('navigationModeTitle')}</CardTitle>
                  <CardDescription>{t('navigationModeDescription')}</CardDescription>
                </div>
                {isRecalculating && <Loader2 className="animate-spin text-primary" />}
              </div>
          </CardHeader>
          <CardContent className="space-y-4">
              <div className="bg-muted p-4 rounded-lg text-center">
                  <p className="text-sm text-muted-foreground">{t('upNext')}</p>
                  <p className="text-2xl font-bold">{currentStep.maneuver.instruction}</p>
                  <p className="text-4xl font-bold mt-2">{getSmallDistance(currentStep.distance)}</p>
              </div>
              <div className="flex items-center gap-4">
                  <Progress value={progress} className="h-2 flex-grow" />
                  <div className="text-right">
                      <p className="font-semibold">{getDistance(remainingDistanceInCurrentLeg)}</p>
                      <p className="text-xs text-muted-foreground">{t('remainingDistance')}</p>
                  </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">{t('stepProgress', { current: currentStepIndex + 1, total: navigationSteps.length})}</p>
          </CardContent>
          <CardFooter className="flex-col gap-2">
               <div className="grid grid-cols-2 gap-2 w-full">
                  <Button size="icon" variant="outline" onClick={prevStep} disabled={currentStepIndex === 0}>
                      <ChevronLeft />
                  </Button>
                  <Button size="icon" variant="outline" onClick={nextStep} disabled={currentStepIndex === navigationSteps.length - 1}>
                      <ChevronRight />
                  </Button>
               </div>
              <div className="grid grid-cols-2 gap-2 w-full pt-2 border-t">
                  <Button variant="destructive" onClick={handleExitNavigation}>
                      <X /> {t('exitNavigationButton')}
                  </Button>
                  <Button variant="outline" onClick={simulationState.current.intervalId ? handlePauseSimulation : handleSimulateRoute}>
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? <Pause /> : <Play />}
                    {simulationState.current.intervalId && !simulationState.current.isPaused ? t('pauseSimulationButton') : t('simulateRouteButton')}
                  </Button>
              </div>
               <div className="grid grid-cols-2 gap-2 w-full pt-2">
                  <Button variant="outline" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
                    <Maximize /> {t('fullscreenButton')}
                  </Button>
                   <TooltipProvider>
                      <Tooltip>
                          <TooltipTrigger asChild>
                              <Button variant="outline" onClick={handleToggleWakeLock}>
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

          {/* Mobile Navigation UI */}
          {isMobileView && mobileNavPanel}
          
          {/* Desktop Navigation UI */}
           <div className={cn(
              "absolute top-0 right-0 h-full p-4 flex items-center z-[1000]",
              isMobileView && "hidden" // Hide on mobile view
            )}>
              <div className="pointer-events-auto">
                {desktopNavPanel}
              </div>
          </div>

           {/* Common Navigation Controls */}
           <div className="absolute top-4 right-4 z-[1001] flex flex-col gap-2">
                {!followUser && (
                    <Button size="icon" onClick={() => setFollowUser(true)}>
                        <Crosshair />
                    </Button>
                )}
            </div>
      </div>
    );
  }

  return (
    <main className={cn(
      "h-screen w-screen grid transition-all duration-300",
      isMobileView ? "grid-rows-[auto_1fr]" : "grid-cols-[30rem_1fr]",
    )}>
      <div className={cn(
        "bg-card text-card-foreground flex flex-col h-full",
        isMobileView ? "overflow-y-auto max-h-[50vh]" : "max-h-screen"
      )}>
        <FormAndResultsContent
          form={form}
          fields={fields}
          remove={remove}
          insert={insert}
          handleSwapStops={handleSwapStops}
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
          allSteps={allSteps}
          getStepInfo={getStepInfo}
          isPending={isPending}
          routeError={routeError}
          onSubmit={onSubmit}
          isMobileView={isMobileView}
          setIsMobileView={setIsMobileView}
          showControls={showControls}
          setShowControls={setShowControls}
        />
      </div>
      
      <div className={cn(
        "h-full w-full",
        isMobileView && "h-full"
      )}>
        <GeoMap
          waypoints={result?.waypoints}
          routes={result?.routes}
          selectedRoute={selectedRoute}
          hoveredRoute={hoveredRoute}
          onMapClick={handleMapClick}
          landmarks={result?.landmarks}
        />
      </div>
    </main>
  );
}

    

    