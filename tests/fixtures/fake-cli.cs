// Deterministic fake `claude` CLI fixture (Windows PE executable).
//
// Behavior is controlled by a text config file named `fake-cli.config.txt`
// located next to this executable (key=value, one per line). Tests write this
// file before spawning so every outcome is deterministic without a real
// Claude Code installation, network, or Anthropic API.
//
// Supported keys:
//   mode        = success | auth | permission | timeout | non_zero   (default: success)
//   version     = version string printed for `--version`             (default: 1.0.0)
//   output      = stdout text for `-p <prompt>` in success mode      (default: fake response)
//   delay_ms    = milliseconds to sleep before responding            (default: 0)
//   exit_code   = exit code for non_zero mode                        (default: 1)

using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;

class FakeCli
{
    static int Main(string[] args)
    {
        var config = LoadConfig();

        string mode = Get(config, "mode", "success");
        string version = Get(config, "version", "1.0.0");
        string output = Get(config, "output", "fake response");
        int delayMs = ParseInt(Get(config, "delay_ms", "0"), 0);
        int exitCode = ParseInt(Get(config, "exit_code", "1"), 1);

        // `claude --version` -> availability check
        if (args.Length > 0 && args[0] == "--version")
        {
            Console.Out.WriteLine(version);
            return 0;
        }

        // `echo_env=1` -> dump every environment variable the child received,
        // one per line, then exit 0. Used to assert the adapter does not leak
        // the server process environment into the child.
        if (Get(config, "echo_env", "0") == "1")
        {
            var vars = Environment.GetEnvironmentVariables();
            var keys = new System.Collections.ArrayList();
            foreach (System.Collections.DictionaryEntry de in vars)
            {
                keys.Add(de.Key.ToString());
            }
            keys.Sort(System.Collections.Comparer.Default);
            foreach (string k in keys)
            {
                Console.Out.WriteLine(k + "=" + vars[k]);
            }
            return 0;
        }

        // Everything else is treated as `claude -p <prompt>` (invoke).
        if (delayMs > 0)
        {
            Thread.Sleep(delayMs);
        }

        switch (mode)
        {
            case "timeout":
                // Simulate a hung CLI: never exits on its own.
                Thread.Sleep(Timeout.Infinite);
                return 0; // unreachable
            case "success":
                Console.Out.WriteLine(output);
                return 0;
            case "auth":
                Console.Error.WriteLine("authentication failed: invalid credentials");
                return 1;
            case "permission":
                Console.Error.WriteLine("permission denied: access denied");
                return 1;
            case "non_zero":
                Console.Error.WriteLine("Execution failed");
                return exitCode;
            default:
                Console.Out.WriteLine(output);
                return 0;
        }
    }

    static Dictionary<string, string> LoadConfig()
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            var path = Path.Combine(AppContext.BaseDirectory, "fake-cli.config.txt");
            if (File.Exists(path))
            {
                foreach (var rawLine in File.ReadAllLines(path))
                {
                    var line = rawLine.Trim();
                    if (line.Length == 0 || line.StartsWith("#")) continue;
                    var idx = line.IndexOf('=');
                    if (idx < 0) continue;
                    var key = line.Substring(0, idx).Trim();
                    var val = line.Substring(idx + 1).Trim();
                    if (key.Length > 0) result[key] = val;
                }
            }
        }
        catch
        {
            // Best-effort config; defaults apply if unreadable.
        }
        return result;
    }

    static string Get(Dictionary<string, string> config, string key, string defaultValue)
    {
        string v;
        return config.TryGetValue(key, out v) ? v : defaultValue;
    }

    static int ParseInt(string s, int defaultValue)
    {
        try { return int.Parse(s); } catch { return defaultValue; }
    }
}
