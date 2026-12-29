export const commands = {
  page: {
    title: "Guide",
    subtitle: "How to use the bot on WhatsApp and the website features.",
    pickPlatform: "Pick a guide platform",
  },
  platform: {
    whatsapp: "WhatsApp Bot",
    website: "Website",
  },
  chip: {
    copied: "Copied!",
    copy: "Copy {{text}}",
    copyCommand: "Copy command {{text}}",
  },
  card: {
    examples: "Examples",
  },
  quickStart: {
    title: "Quick start",
    send: "Send",
    inGroup: "in the WhatsApp group",
    step2: "The bot replies and your progress is recorded",
    step3: "Check your rank on the web leaderboard",
    prefixA: "Every command works with a prefix",
    or: "or",
    prefixB: "- both do the same. The bot only responds in configured groups.",
  },
  category: {
    lapor: {
      title: "Report Activity",
      summary:
        "The main way to log workouts. A valid report adds to your weekly streak, season points, and total active days.",
      report: {
        description:
          "Report your workout or daily activity. The command position is flexible - start, middle, or end of the message.",
        note: "Max 3 reports per day. The 2nd and 3rd still count as 1 day, but the points are halved. You get 1 free Streak Freeze per season, +1 more for every 4-week streak.",
      },
      backReport: {
        description:
          "Send a late report if you forgot, for the last 7 days. Write the date first: /lapor-kemarin 20-12-2026 morning run. Without a date, the report counts for yesterday.",
        note: "The date must use the DD-MM-YYYY format and can go back at most 7 days (use /lapor for today). Max 3 reports per target day - the 2nd/3rd still count as 1 active day with points halved. On the web, pick the date with the date picker in the Report form. You cannot cancel a past report with /cancel (today only).",
      },
      walk: {
        description:
          "Log your daily steps as a main report - it counts for the streak, points, and the web step leaderboard. Steps only, distance only, or both.",
        note: "Steps or distance is REQUIRED (min 100 steps, max 250,000) - without a valid number the report is not recorded. Free format: 12.500, 12,500, 8rb, 8k, or glued like 12500langkah. Distance alone counts 1 km = 1,300 steps. With both, the steps are counted and the distance is shown in the reply. A duration like `jalan 30 menit` counts as a normal report.",
      },
    },
    sidequest: {
      title: "Daily Side Quest",
      summary:
        "Bonus daily quests for challengers with a job - easy, medium, and hard, with bonus points per difficulty.",
      view: {
        description: "See today's easy, medium, and hard side quests for your profile.",
        note: "Easy: walk at least 4,000 steps or cycle 5 km. Medium/hard: light training that scales slightly with your job rank.",
      },
      complete: {
        description:
          "Report a completed side quest. The activity name must match the quest list exactly, and the target must be met.",
        note: "Side quest slots (3 per day) are separate from main reports. Steps from easy side quests also count toward your walking total on the web.",
      },
    },
    cancel: {
      title: "Cancel Reports",
      summary: "Wrong input? Cancel your report - only on the same day you reported.",
      latest: {
        description:
          "Cancel today's latest main report. With 2-3 reports, only the last one is removed.",
      },
      all: {
        description: "Remove all of today's main reports and recalculate your progress.",
      },
      latestSidequest: {
        description: "Cancel today's latest side quest.",
      },
      allSidequest: {
        description: "Remove all of today's side quests.",
      },
    },
    strava: {
      title: "Strava Integration",
      summary: "Connect Strava once, and your runs report automatically without a command.",
      connect: {
        description:
          "Get a Strava authorization link. If you send it in the group, the bot redirects you to a private chat for security.",
        note: "After you connect, the bot reports your Strava activities automatically.",
      },
      disconnect: {
        description: "Disconnect your Strava account from your profile.",
      },
    },
    help: {
      title: "Help",
      summary: "Direct guidance from the bot inside the chat.",
      help: {
        description: "Show a short list of commands.",
      },
      tutorial: {
        description:
          "Show the full bot guide, including RPG attributes and the side quest flow.",
      },
    },
  },
  website: {
    fromViewer: "From Spectator to Challenger",
    intro: "{{url}} - every feature below shares the same data as the WhatsApp bot.",
    steps: {
      openLeaderboard: {
        title: "Open the Leaderboard",
        description:
          "Anyone can see the season ranking, streak, and step leaderboard - no login needed.",
      },
      login: {
        title: "Log In with Your WhatsApp Number",
        description:
          "Click the Log in button at the top right, then enter the WhatsApp number you use to report in the group.",
      },
      completeProfile: {
        title: "Complete Your Profile and Pick a Job",
        description:
          "Set your display name and pick your RPG job. The job decides which attributes grow and your daily side quests.",
      },
      reportOnWeb: {
        title: "Report on the Website",
        description:
          "The Today's Report panel on the Profile page works exactly like /lapor - side quests included. It shares the daily 3-report quota with WhatsApp.",
      },
      weeklyGoal: {
        title: "Set a Weekly Goal",
        description:
          "Set your weekly activity goal. When you reach it, the bot sends a celebration message to the WhatsApp group.",
      },
      connectStrava: {
        title: "Connect Strava",
        description:
          "From the Profile page, connect Strava so your runs and rides report automatically without a command.",
      },
    },
    oneAccountTitle: "One Account, Two Doors",
    oneAccountBody:
      "Reports from the web and WhatsApp go to the same streak, points, and leaderboard. The 3-per-day quota is shared too - report from either side, your progress stays one.",
  },
  cta: {
    title: "Ready to start?",
    bodyA: "Send your first",
    bodyB:
      "in the WhatsApp group, then come back here to watch your name climb the leaderboard.",
    viewLeaderboard: "View the Leaderboard",
  },
};
