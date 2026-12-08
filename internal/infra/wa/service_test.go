package wa

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func newTestService(t *testing.T) *Service {
	t.Helper()
	return NewService(filepath.Join(t.TempDir(), "whatsapp.db"), nil)
}

func TestReadWAVersionCacheMissingFile(t *testing.T) {
	svc := newTestService(t)

	cache, err := svc.readWAVersionCache()
	if err != nil {
		t.Fatalf("expected no error for missing cache, got %v", err)
	}
	if cache != nil {
		t.Fatalf("expected nil cache, got %+v", cache)
	}
}

func TestWAVersionCacheRoundTrip(t *testing.T) {
	svc := newTestService(t)

	if err := svc.writeWAVersionCache("2.3000.1037000000"); err != nil {
		t.Fatalf("write cache: %v", err)
	}

	cache, err := svc.readWAVersionCache()
	if err != nil {
		t.Fatalf("read cache: %v", err)
	}
	if cache == nil {
		t.Fatal("expected cache to be read back, got nil")
	}
	if cache.Version != "2.3000.1037000000" {
		t.Errorf("version = %q, want %q", cache.Version, "2.3000.1037000000")
	}
	if time.Since(cache.FetchedAt) > time.Minute {
		t.Errorf("FetchedAt = %v, want recent timestamp", cache.FetchedAt)
	}
}

func TestWAVersionCacheLocation(t *testing.T) {
	svc := newTestService(t)

	if err := svc.writeWAVersionCache("2.3000.1037000000"); err != nil {
		t.Fatalf("write cache: %v", err)
	}

	want := filepath.Join(filepath.Dir(svc.dbBasePath), waVersionCacheFile)
	if got := svc.waVersionCachePath(); got != want {
		t.Errorf("cache path = %q, want %q", got, want)
	}
	if _, err := os.Stat(want); err != nil {
		t.Errorf("expected cache file at %q: %v", want, err)
	}

	// The atomic write should not leave temporary files behind.
	entries, err := os.ReadDir(filepath.Dir(want))
	if err != nil {
		t.Fatalf("read cache dir: %v", err)
	}
	for _, entry := range entries {
		if entry.Name() != waVersionCacheFile {
			t.Errorf("unexpected file %q in cache dir", entry.Name())
		}
	}
}

func TestReadWAVersionCacheCorrupt(t *testing.T) {
	svc := newTestService(t)

	if err := os.MkdirAll(filepath.Dir(svc.dbBasePath), 0o755); err != nil {
		t.Fatalf("create dir: %v", err)
	}
	if err := os.WriteFile(svc.waVersionCachePath(), []byte("not json"), 0o644); err != nil {
		t.Fatalf("write corrupt cache: %v", err)
	}

	if _, err := svc.readWAVersionCache(); err == nil {
		t.Fatal("expected error for corrupt cache, got nil")
	}
}
