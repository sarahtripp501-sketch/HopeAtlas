"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { listenForNotificationTaps } from "../lib/nativeReminders";

// Renders nothing. While the app is open, it watches for taps on our phone
// reminders and takes the person to the screen the reminder is about.
export default function NotificationRouter() {
  const router = useRouter();

  useEffect(
    function () {
      let stop = null;
      let cancelled = false;

      listenForNotificationTaps(function (route) {
        router.push(route);
      }).then(function (fn) {
        if (cancelled) fn();
        else stop = fn;
      });

      return function () {
        cancelled = true;
        if (stop) stop();
      };
    },
    [router]
  );

  return null;
}