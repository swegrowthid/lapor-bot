package wa

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/mdp/qrterminal"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/store"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types/events"
	walog "go.mau.fi/whatsmeow/util/log"
	_ "modernc.org/sqlite"
)

const (
	waVersionCacheFile    = "wa_version.json"
	waVersionCacheTTL     = 24 * time.Hour
	waVersionFetchTimeout = 10 * time.Second
)

// waVersionCache is persisted next to the WhatsApp SQLite store so the
// version fetched from web.whatsapp.com survives restarts. Without it every
// boot would have to hit the network before the client can connect.
type waVersionCache struct {
	Version   string    `json:"version"`
	FetchedAt time.Time `json:"fetched_at"`
}

type Service struct {
	client         *whatsmeow.Client
	dbBasePath     string
	log            walog.Logger
	messageHandler func(ctx context.Context, client *whatsmeow.Client, evt *events.Message)
}

func NewService(dbBasePath string, logger walog.Logger) *Service {
	return &Service{
		dbBasePath: dbBasePath,
		log:        logger,
	}
}

func (s *Service) Initialize(ctx context.Context) error {
	s.ensureWAVersion(ctx)

	var device *store.Device
	var sqlContainer *sqlstore.Container

	// Always initialize SQLite container first
	dbAddress := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)", s.dbBasePath)
	var err error
	sqlContainer, err = sqlstore.New(context.Background(), "sqlite", dbAddress, s.log)
	if err != nil {
		return fmt.Errorf("failed to initialize database: %w", err)
	}

	// Try to get device from SQLite first
	sqliteDevices, err := sqlContainer.GetAllDevices(context.Background())
	if err != nil {
		return fmt.Errorf("failed to get devices from SQLite: %w", err)
	}

	// If device exists in SQLite, use it
	if len(sqliteDevices) > 0 {
		device = sqliteDevices[0]
		s.log.Infof("Device loaded from SQLite")

		// Note: Auto-backup will be triggered after successful connection
		// in the event handler, not here during initialization
	} else {
		// New device
		device = sqlContainer.NewDevice()
		s.log.Infof("New device created")
	}

	// Initialize client
	s.client = whatsmeow.NewClient(device, s.log)
	s.registerEventHandlers()

	return nil
}

func (s *Service) Connect() error {
	if s.client == nil {
		return fmt.Errorf("client not initialized")
	}
	if s.client.IsConnected() {
		return nil
	}
	return s.client.Connect()
}

func (s *Service) Disconnect() {
	if s.client != nil {
		s.client.Disconnect()
	}
}

func (s *Service) SetMessageHandler(handler func(ctx context.Context, client *whatsmeow.Client, evt *events.Message)) {
	s.messageHandler = handler
}

func (s *Service) registerEventHandlers() {
	s.client.AddEventHandler(func(evt interface{}) {
		switch v := evt.(type) {
		case *events.Message:
			if s.messageHandler != nil {
				go s.messageHandler(context.Background(), s.client, v)
			}
		case *events.Connected:
			s.log.Infof("WhatsApp connected successfully")
		case *events.LoggedOut:
			s.log.Infof("WhatsApp logged out")
		}
	})
}

func (s *Service) GetClient() *whatsmeow.Client {
	return s.client
}

func (s *Service) IsLoggedIn() bool {
	return s.client.Store.ID != nil
}

func (s *Service) Pair(phone string) (string, error) {
	if s.IsLoggedIn() {
		return "", fmt.Errorf("already logged in")
	}

	// Ensure connected before pairing
	if !s.client.IsConnected() {
		return "", fmt.Errorf("client not connected")
	}

	// PairPhone(phone, showPushNotification, clientType, clientDisplayName)
	code, err := s.client.PairPhone(context.Background(), phone, true, whatsmeow.PairClientChrome, "Chrome (Linux)")
	if err != nil {
		return "", err
	}

	return code, nil
}

func (s *Service) PrintQR() {
	if s.client.Store.ID == nil {
		qrChan, _ := s.client.GetQRChannel(context.Background())
		err := s.client.Connect()
		if err != nil {
			fmt.Println("Failed to connect for QR:", err)
			return
		}
		for evt := range qrChan {
			if evt.Event == "code" {
				fmt.Println("QR Code:", evt.Code)
				qrterminal.GenerateHalfBlock(evt.Code, qrterminal.L, os.Stdout)
			} else {
				fmt.Println("Login event:", evt.Event)
			}
		}
	}
}

// ensureWAVersion makes sure the WhatsApp web client version used in the
// handshake is reasonably recent, since the version compiled into whatsmeow
// goes stale and the server rejects outdated clients.
//
// Resolution order:
//  1. WA_VERSION env var (manual override).
//  2. Cached version from a previous run (fast path, no network on boot).
//  3. Freshly fetched version, only on a cold start without a usable cache.
//
// A stale cache is still applied so the current boot is not delayed; the
// refreshed version is persisted and used from the next start onwards.
func (s *Service) ensureWAVersion(ctx context.Context) {
	if v := os.Getenv("WA_VERSION"); v != "" {
		if s.applyWAVersion(v) {
			s.log.Infof("WA version overridden from WA_VERSION env: %s", store.GetWAVersion().String())
			return
		}
		s.log.Warnf("Ignoring invalid WA_VERSION %q", v)
	}

	cached, err := s.readWAVersionCache()
	switch {
	case err != nil:
		s.log.Warnf("Failed to read cached WA version: %v", err)
	case cached != nil && s.applyWAVersion(cached.Version):
		if time.Since(cached.FetchedAt) < waVersionCacheTTL {
			return
		}
		s.log.Infof("Cached WA version is older than %s, refreshing in background", waVersionCacheTTL)
		go s.refreshWAVersionCache()
		return
	case cached != nil:
		s.log.Warnf("Ignoring invalid cached WA version %q", cached.Version)
	}

	fetchCtx, cancel := context.WithTimeout(ctx, waVersionFetchTimeout)
	defer cancel()
	version, err := s.fetchWAVersion(fetchCtx)
	if err != nil {
		s.log.Warnf("Failed to fetch latest WA version, using compiled %s: %v", store.GetWAVersion().String(), err)
		return
	}
	s.applyWAVersion(version)
	if err := s.writeWAVersionCache(version); err != nil {
		s.log.Warnf("Failed to cache WA version: %v", err)
	}
}

// refreshWAVersionCache fetches the latest version in the background and only
// persists it. It deliberately does not call store.SetWAVersion, because that
// mutates process-wide state used by the handshake and could race with a live
// connection.
func (s *Service) refreshWAVersionCache() {
	ctx, cancel := context.WithTimeout(context.Background(), waVersionFetchTimeout)
	defer cancel()

	version, err := s.fetchWAVersion(ctx)
	if err != nil {
		s.log.Warnf("Failed to refresh WA version cache: %v", err)
		return
	}
	if version == store.GetWAVersion().String() {
		// Still update the timestamp so we don't refetch on every boot.
		s.log.Infof("WA version is up to date: %s", version)
	} else {
		s.log.Infof("New WA version available: %s (current %s), will be used after restart", version, store.GetWAVersion().String())
	}
	if err := s.writeWAVersionCache(version); err != nil {
		s.log.Warnf("Failed to cache WA version: %v", err)
	}
}

func (s *Service) fetchWAVersion(ctx context.Context) (string, error) {
	latest, err := whatsmeow.GetLatestVersion(ctx, nil)
	if err != nil {
		return "", err
	}
	return latest.String(), nil
}

// applyWAVersion parses and applies a version string. It returns false if the
// string is not a valid WhatsApp version.
func (s *Service) applyWAVersion(version string) bool {
	parsed, err := store.ParseVersion(version)
	if err != nil {
		s.log.Warnf("Invalid WA version %q: %v", version, err)
		return false
	}
	current := store.GetWAVersion()
	if parsed.String() != current.String() {
		store.SetWAVersion(parsed)
		s.log.Infof("Using WA version %s (compiled default %s)", parsed.String(), current.String())
	}
	return true
}

func (s *Service) waVersionCachePath() string {
	return filepath.Join(filepath.Dir(s.dbBasePath), waVersionCacheFile)
}

func (s *Service) readWAVersionCache() (*waVersionCache, error) {
	path := s.waVersionCachePath()
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	var cache waVersionCache
	if err := json.Unmarshal(data, &cache); err != nil {
		return nil, fmt.Errorf("parse %s: %w", path, err)
	}
	if cache.Version == "" {
		return nil, nil
	}
	return &cache, nil
}

// writeWAVersionCache writes the cache atomically so a crash mid-write cannot
// leave a truncated file behind.
func (s *Service) writeWAVersionCache(version string) error {
	path := s.waVersionCachePath()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.Marshal(waVersionCache{
		Version:   version,
		FetchedAt: time.Now().UTC(),
	})
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), waVersionCacheFile+".*")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmpName, path)
}
